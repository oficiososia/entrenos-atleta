"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { repartoDelCalentamiento, repartoDeLaVuelta, textoDelCalentamiento, textoDeLaVuelta } from "@/lib/donde-hacerlo/calentamiento";
import { redondearCasa } from "@/lib/donde-hacerlo/casa";
import { metrosEntre, recortarLinea, unirTrozos } from "@/lib/donde-hacerlo/linea";
import { comoHacerLaSerie, lineaDeLaSerie, type ComoHacerLaSerie } from "@/lib/donde-hacerlo/serie";
import { exigenciaDe, partesDeLaSesion, type PartesDeLaSesion } from "@/lib/donde-hacerlo/sesion";
import { proponerSitios, type SitioPropuesto } from "@/lib/donde-hacerlo/sitios";
import { sitiosPosibles } from "@/lib/donde-hacerlo/sitios-queries";
import type { Punto } from "@/lib/geo";
import { leerMisSitios } from "@/lib/meteo/sitios-queries";
import { medidaDeLaRuta, simplificarRuta, type PuntoDeRuta } from "@/lib/rutas/forma-de-la-ruta";
import { trazarRecorrido } from "@/lib/rutas/rutas-escritura";
import { createClient } from "@/lib/supabase/server";
import { puntosDePasoDeUnaLinea } from "@/lib/rutas/trazar";

/**
 * «DÓNDE HACERLO»: para una sesión con series, el sitio que encaja y la ruta
 * entera desde la salida (calentamiento hasta el sitio, la serie con sus
 * vueltas, vuelta a la calma hasta casa), por carreteras o caminos reales con
 * BRouter: el MISMO motor y la misma llamada que «Trazar un recorrido» de «Mis
 * rutas» (`trazarRecorrido`). Las tres partes se piden a la vez.
 *
 * La SALIDA: la que manda el teléfono (la casa guardada en el dispositivo, «Dónde
 * estoy» o un punto tocado en el mapa) o, si no manda ninguna, el sitio principal
 * del tiempo del atleta. Siempre redondeada a ~100 m (`redondearCasa`) antes de
 * usarla. A BRouter solo van coordenadas y el perfil, nada del atleta; la salida
 * no se guarda en ningún sitio.
 *
 * La sesión se lee en el servidor (por su id y su día): no se fía de lo que
 * mande el cliente.
 */

const Lat = z.number().min(-90).max(90);
const Lon = z.number().min(-180).max(180);
const Entrada = z.object({
  asignacionId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  salida: z.object({ lat: Lat, lon: Lon }).nullable(),
  sitioId: z.string().max(80).nullable(),
});

/** Cada parte, aligerada: es lo que se pinta y lo que va al GPX. */
const PUNTOS_POR_PARTE = 1_000;
/** Más cerca que esto, la salida ya está en el sitio: no hay camino que trazar. */
const YA_ESTA_M = 40;

export interface ParteDeLaRuta {
  puntos: PuntoDeRuta[];
  largoM: number;
  subidaM: number;
  texto: string;
}

export interface SitioEnLaHoja {
  id: string;
  nombre: string | null;
  fuente: SitioPropuesto["fuente"];
  linea: Punto[];
  largoM: number;
  caminoEstimadoM: number;
  cerrado: boolean;
  /** Pendiente media (%), sin signo: la del sentido en que se hace. */
  pendientePct: number;
}

export type RespuestaDondeHacerlo =
  | { estado: "sin-salida"; etiqueta: string }
  | { estado: "sin-sitio"; etiqueta: string; salida: Punto; calculando: boolean; motivo: string }
  | {
      estado: "ok";
      etiqueta: string;
      salida: Punto;
      /** Los tramos de la zona aún se calculan: puede haber más sitios si se pregunta otra vez. */
      calculando: boolean;
      estimado: boolean;
      sitios: SitioEnLaHoja[];
      elegido: string;
      serieTexto: string;
      calentamiento: ParteDeLaRuta;
      serie: ParteDeLaRuta;
      vuelta: ParteDeLaRuta;
      largoM: number;
      subidaM: number;
    }
  | { estado: "error"; motivo: string };

async function trazar(puntos: Punto[], deporte: PartesDeLaSesion["deporte"]): Promise<PuntoDeRuta[]> {
  if (puntos.length === 2 && metrosEntre(puntos[0], puntos[1]) < YA_ESTA_M) return [{ ...puntos[0], ele: null }];
  const r = await trazarRecorrido(puntos, deporte);
  if (!r.ok) throw new Error(r.motivo);
  return r.datos;
}

function parte(puntos: PuntoDeRuta[], texto: (largoM: number) => string): ParteDeLaRuta {
  const ligeros = simplificarRuta(puntos, PUNTOS_POR_PARTE);
  const m = medidaDeLaRuta(ligeros);
  const largoM = m?.largoM ?? 0;
  return { puntos: ligeros, largoM, subidaM: m?.subidaM ?? 0, texto: texto(largoM) };
}

/** El trozo del sitio que se usa en cada pasada, y dónde se acaba la serie. */
function lineaDelSitio(sitio: SitioPropuesto, como: ComoHacerLaSerie): { pasada: Punto[]; fin: Punto } {
  const pasada = sitio.cerrado ? sitio.orientada : recortarLinea(sitio.orientada, 0, como.pasadaM);
  const fin = como.acabaEn === "inicio" ? pasada[0] : pasada[pasada.length - 1];
  return { pasada, fin };
}

export async function prepararDondeHacerlo(entrada: unknown): Promise<RespuestaDondeHacerlo> {
  const athlete = await requireAthlete();
  const p = Entrada.safeParse(entrada);
  if (!p.success) return { estado: "error", motivo: "La petición no es válida." };
  const { asignacionId, fecha, sitioId } = p.data;

  const sesion = (await fetchMyAssignments({ from: fecha, to: fecha })).find((a) => a.id === asignacionId);
  if (!sesion) return { estado: "error", motivo: "Esa sesión ya no está." };
  const deporte = sesion.discipline_code === "carrera" ? "carrera" : sesion.discipline_code === "ciclismo" ? "bici" : null;
  if (!deporte) return { estado: "error", motivo: "Solo para carrera y bici." };

  // Zonas de RITMO en carrera; en bici van en vatios y no dan velocidad (`sesion.ts`).
  const zonas =
    deporte === "carrera"
      ? ((await getAthleteZones(await createClient(), athlete.id, { ftpWattsEspejo: null, bodyWeightKg: null }))?.find(
          (d) => d.disciplineKind === "carrera",
        )?.zones ?? [])
      : [];
  const partes = partesDeLaSesion(sesion.structure, deporte, zonas);
  if (!partes) return { estado: "error", motivo: "Esta sesión no tiene series que hacer en la calle." };
  const etiqueta = partes.serie.etiqueta;

  let salida: Punto | null = p.data.salida ? redondearCasa(p.data.salida) : null;
  if (!salida) {
    const { sitios } = await leerMisSitios();
    const principal = sitios[0];
    salida = principal ? redondearCasa(principal) : null;
  }
  if (!salida) return { estado: "sin-salida", etiqueta };

  const posibles = await sitiosPosibles(salida, deporte, exigenciaDe(partes.serie));
  const propuestos = proponerSitios(posibles.sitios, salida, partes.serie, deporte, partes.calentamiento?.metros ?? null);
  if (propuestos.length === 0) {
    return {
      estado: "sin-sitio",
      etiqueta,
      salida,
      calculando: posibles.calculando,
      motivo: posibles.calculando
        ? "Buscando sitios cerca: es la primera vez que se mira esta zona y tarda un minuto."
        : partes.serie.pendiente.min > 0
          ? "No hay una cuesta como la de la serie cerca de la salida. Prueba a salir de otro sitio."
          : "No hay un llano donde quepa la serie cerca de la salida. Prueba a salir de otro sitio.",
    };
  }

  const sitio = propuestos.find((s) => s.id === sitioId) ?? propuestos[0];
  const como = comoHacerLaSerie(partes.serie, { largoM: sitio.largoM, cerrado: sitio.cerrado });
  const { pasada, fin } = lineaDelSitio(sitio, como);

  try {
    const [ida, pasadaTrazada, vuelta] = await Promise.all([
      trazar([salida, sitio.inicio], deporte),
      trazar(puntosDePasoDeUnaLinea(pasada), deporte),
      trazar([fin, salida], deporte),
    ]);
    const lineaSerie = lineaDeLaSerie(pasadaTrazada, como);
    const calentamiento = parte(ida, (m) => textoDelCalentamiento(partes.calentamiento, repartoDelCalentamiento(partes.calentamiento, m)));
    const serie = parte(lineaSerie, () => como.texto);
    const vueltaACasa = parte(vuelta, (m) => textoDeLaVuelta(partes.vueltaALaCalma, repartoDeLaVuelta(partes.vueltaALaCalma, m)));
    const total = medidaDeLaRuta(simplificarRuta(unirTrozos([ida, lineaSerie, vuelta]), PUNTOS_POR_PARTE * 2));
    return {
      estado: "ok",
      etiqueta,
      salida,
      calculando: posibles.calculando,
      estimado: partes.serie.estimado || !!partes.calentamiento?.estimado || !!partes.vueltaALaCalma?.estimado,
      sitios: propuestos.map((s) => ({ id: s.id, nombre: s.nombre, fuente: s.fuente, linea: s.orientada, largoM: s.largoM, caminoEstimadoM: s.caminoEstimadoM, cerrado: s.cerrado, pendientePct: Math.abs(s.pendientePct) })),
      elegido: sitio.id,
      serieTexto: como.texto,
      calentamiento,
      serie,
      vuelta: vueltaACasa,
      largoM: total?.largoM ?? calentamiento.largoM + serie.largoM + vueltaACasa.largoM,
      subidaM: total?.subidaM ?? 0,
    };
  } catch (e) {
    return { estado: "error", motivo: e instanceof Error ? e.message : "No se ha podido trazar la ruta." };
  }
}
