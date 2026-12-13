"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { MOTIVO_TOPE_SERVICIOS_EXTERNOS, permitirServicioExterno } from "@/lib/seguridad/limite-servicios-externos";
import { obtenerCondicionEn } from "@/lib/meteo/open-meteo";
import { BUCLE_MAX_M, BUCLE_MIN_M, buscarBucles, FACTOR_RODEO, PERFIL, type Bucle } from "@/lib/rutas/bucles";
import { consultarBrouter } from "@/lib/rutas/brouter-consulta";
import type { VientoEnRuta } from "@/lib/rutas/viento";

/**
 * Genera bucles con BRouter. La ubicación viaja en el cuerpo de la action y no
 * se persiste; a BRouter le llega la salida redondeada a su rejilla y los
 * vértices del triángulo, que ya son un derivado y no el portal de casa. La
 * llamada en sí, con su caché, vive en `lib/rutas/brouter-consulta.ts`.
 */
const Entrada = z
  .object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    objetivoM: z.number().int().min(BUCLE_MIN_M),
    tipo: z.enum(["running", "riding"]),
  })
  // El tope es por disciplina: 60 km a pie y 200 en bici (ver `BUCLE_MAX_M`).
  .refine((e) => e.objetivoM <= BUCLE_MAX_M[e.tipo]);

/**
 * `ResultadoBucles` (en `lib/rutas/bucles.ts`) no lleva viento — solo bucles.
 * Aquí se envuelve para que la pantalla también reciba el viento que se usó
 * para ordenarlos, sin tocar aquel tipo.
 *
 * `viento: null` cubre TRES casos a la vez, y a la pantalla no le hace falta
 * distinguirlos: no se pidió condición (fuera del alcance del pronóstico),
 * la petición falló, o el proveedor no tenía dato para esta hora exacta. En
 * los tres, `ordenarBucles` ya recibió `viento: undefined` y ordenó igual que
 * siempre — ver `obtenerVientoActual`.
 */
export type ResultadoBusquedaRutas =
  | { estado: "ok"; bucles: Bucle[]; viento: VientoEnRuta | null }
  | { estado: "error"; motivo: string };

/**
 * Pide el viento actual en el punto de salida, para que `buscarBucles` pueda
 * usarlo como desempate (ver `ordenarBucles` en `lib/rutas/bucles.ts`).
 *
 * REGLA DURA: esto nunca puede tumbar la búsqueda de rutas, que es la función
 * principal de esta pantalla. Cualquier fallo —red, forma de la respuesta,
 * fuera del alcance del pronóstico gratuito— se loguea con `console.warn` y
 * se resuelve a `undefined`; quien llama entonces sigue exactamente con el
 * comportamiento de siempre (mismo patrón que `proposeThresholdsToCoach` en
 * `entrenos-online/app/(app)/zonas/actions.ts`: el guardado/búsqueda
 * principal no puede depender de un servicio de terceros que no es el core).
 */
async function obtenerVientoActual(lat: number, lon: number): Promise<VientoEnRuta | undefined> {
  try {
    const resultado = await obtenerCondicionEn(lat, lon, new Date().toISOString());

    if (!resultado.ok) {
      console.warn(
        "[tramos.buscarRutasCerca] no se pudo obtener el viento (la búsqueda de rutas sigue igual):",
        resultado.error,
      );
      return undefined;
    }

    // `condicion: null` es "la petición funcionó pero no hay dato para esta
    // hora" (ver la nota grande en obtenerCondicionEn) — no es un fallo, pero
    // tampoco hay con qué desempatar.
    if (resultado.condicion === null) return undefined;

    return {
      velocidadKmh: resultado.condicion.vientoKmh,
      direccionGrados: resultado.condicion.vientoDirGrados,
    };
  } catch (e) {
    console.warn(
      "[tramos.buscarRutasCerca] excepción inesperada pidiendo el viento (la búsqueda de rutas sigue igual):",
      e,
    );
    return undefined;
  }
}

export async function buscarRutasCerca(entrada: unknown): Promise<ResultadoBusquedaRutas> {
  const athlete = await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La búsqueda recibida no es válida." };
  }
  // Tope por atleta al proxy de un servicio gratuito (auditoría 13-dic).
  if (!permitirServicioExterno("rutas", athlete.id)) return { estado: "error", motivo: MOTIVO_TOPE_SERVICIOS_EXTERNOS };

  const { lat, lon, objetivoM, tipo } = parseada.data;

  const viento = await obtenerVientoActual(lat, lon);

  const resultado = await buscarBucles({
    origen: { lat, lon },
    objetivoM,
    perfil: PERFIL[tipo],
    consultar: consultarBrouter,
    viento,
    factorRodeo: FACTOR_RODEO[tipo],
    // En bici las rutas son largas: de dos en dos y con segundo intento (el
    // porqué, medido, en `enTandas` y `REINTENTO_SI_DESVIO_PCT`). A pie, como
    // siempre: los cuatro rumbos a la vez y sin reintento.
    ...(tipo === "riding" ? { concurrencia: 2, segundoIntento: true } : {}),
  });

  if (resultado.estado === "error") return resultado;
  return { estado: "ok", bucles: resultado.bucles, viento: viento ?? null };
}
