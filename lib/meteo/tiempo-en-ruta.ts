/**
 * EL TIEMPO EN TU RUTA, tramo a tramo (decisión del 2-nov-2026): a cada tramo
 * de `lib/rutas/paso-por-la-ruta.ts` le toca la franja horaria de la previsión
 * en SU punto medio y a la HORA a la que pasas por él. De esa franja sale lo
 * mismo que en el resto de «El tiempo», con los mismos criterios: el icono y
 * la temperatura; la lluvia SOLO si la franja no es seca (`esSeca`); y el
 * calor (WBGT) con el umbral del aviso de calor de «Hoy» (`calor-del-dia.ts`).
 *
 * Lo único nuevo es el VIENTO RELATIVO a tu rumbo en ese tramo: de cara, a
 * favor o de costado (en cuartos: ±45° de cara o de espalda). Por debajo del
 * umbral en que el viento ya cambia el ritmo (`PARAMETROS_VIENTO_POR_DEFECTO`
 * de `lib/rutas/viento.ts`, Yamashita 2024) es «flojo» venga de donde venga; y
 * un tramo de ida y vuelta (sin rumbo) dice de dónde viene, no si es de cara.
 *
 * La franja de cada tramo la elige el servidor (`franjaDelInstante`); un
 * tramo fuera de los días de la previsión va SIN previsión, dicho en su fila.
 *
 * PURO, con su test al lado. Vale en el cliente (nada de `server-only`).
 */
import { componenteEnContraKmh, PARAMETROS_VIENTO_POR_DEFECTO } from "@/lib/rutas/viento";
import type { TramoDeRuta } from "@/lib/rutas/paso-por-la-ruta";

import { PARAMETROS_AJUSTE_CALOR_POR_DEFECTO } from "./ajuste-ritmo";
import { cardinalDe } from "./cardinal";
import type { FranjaHoraria } from "./prevision-del-dia";
import { iconoDe, type IconoDelTiempo } from "./tiempo-de-la-sesion";
import { esSeca } from "./ventanas-secas";

const ZONA = "Europe/Madrid";

const partesMadrid = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Fecha y «HH:MM» de Madrid de un instante (ms). */
export function fechaYHoraEnMadrid(ms: number): { fecha: string; hora: string } {
  const p = Object.fromEntries(partesMadrid.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/**
 * El instante (ms) de la hora local de Madrid `hora` («07:30») del día `fecha`.
 * Se prueba con los dos desfases de Madrid (+1 en invierno, +2 en verano); la
 * hora que no existe (la que se salta en marzo) cae en la de después.
 */
export function instanteDeMadrid(fecha: string, hora: string): number | null {
  const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  const h = /^(\d{1,2}):(\d{2})$/.exec(hora);
  if (!f || !h || Number(h[1]) > 23 || Number(h[2]) > 59) return null;
  const local = Date.UTC(Number(f[1]), Number(f[2]) - 1, Number(f[3]), Number(h[1]), Number(h[2]));
  for (const desfaseH of [1, 2]) {
    const ms = local - desfaseH * 3_600_000;
    const r = fechaYHoraEnMadrid(ms);
    if (r.fecha === fecha && r.hora === `${h[1].padStart(2, "0")}:${h[2]}`) return ms;
  }
  return local - 3_600_000;
}

/** La franja horaria que contiene el instante `ms` (empieza en su `inicioUtc` y dura una hora); `null` si no hay. */
export function franjaDelInstante(franjas: readonly FranjaHoraria[], ms: number): FranjaHoraria | null {
  return franjas.find((f) => {
    const inicio = Date.parse(f.inicioUtc);
    return inicio <= ms && ms < inicio + 3_600_000;
  }) ?? null;
}

export type TipoDeViento = "de-cara" | "a-favor" | "de-costado" | "flojo" | "variable";

export interface VientoEnTramo {
  tipo: TipoDeViento;
  /** «De cara» · «A favor» · «De costado» · «Flojo» · «Del NO». */
  texto: string;
  kmh: number;
  rachaKmh: number | null;
  /**
   * Hacia dónde empuja el viento RESPECTO A TI (0 = hacia delante, en tu
   * espalda; 180 = contra ti). Para la flecha; `null` sin rumbo.
   */
  flechaRelativa: number | null;
}

/** El viento de una franja respecto al rumbo (de dónde VIENE el viento, como Open-Meteo). */
export function vientoEnTramo(
  rumbo: number | null,
  f: Pick<FranjaHoraria, "vientoKmh" | "vientoDirGrados" | "rachaKmh">,
  umbralKmh: number = PARAMETROS_VIENTO_POR_DEFECTO.umbralVientoKmh,
): VientoEnTramo {
  const base = { kmh: f.vientoKmh, rachaKmh: f.rachaKmh };
  // Hacia dónde va el aire, respecto a hacia dónde vas tú.
  const flechaRelativa = rumbo == null ? null : (((f.vientoDirGrados + 180 - rumbo) % 360) + 360) % 360;
  if (f.vientoKmh < umbralKmh) return { ...base, tipo: "flojo", texto: "Flojo", flechaRelativa };
  if (rumbo == null) return { ...base, tipo: "variable", texto: `Del ${cardinalDe(f.vientoDirGrados)}`, flechaRelativa };
  const enContra = componenteEnContraKmh(rumbo, { velocidadKmh: f.vientoKmh, direccionGrados: f.vientoDirGrados });
  const cos = enContra / f.vientoKmh;
  if (cos >= Math.SQRT1_2) return { ...base, tipo: "de-cara", texto: "De cara", flechaRelativa };
  if (cos <= -Math.SQRT1_2) return { ...base, tipo: "a-favor", texto: "A favor", flechaRelativa };
  return { ...base, tipo: "de-costado", texto: "De costado", flechaRelativa };
}

export interface FilaDeRuta {
  clave: string;
  /** «9:30»: cuando ENTRAS en el tramo. */
  hora: string;
  /** «12,5»: los km donde empieza y acaba. */
  desdeKm: string;
  hastaKm: string;
  subidaM: number;
  /** Sin previsión para esa hora (fuera de los días de la previsión). */
  sinPrevision: boolean;
  icono: IconoDelTiempo | null;
  /** «15°». */
  temperatura: string | null;
  llueve: boolean;
  seca: boolean;
  /** «60 %», SOLO si llueve. */
  lluviaPct: string | null;
  /** «1,2 mm», SOLO si llueve y cae algo. */
  lluviaMm: string | null;
  viento: VientoEnTramo | null;
  /** El WBGT si pasa el umbral del aviso de calor. */
  calor: { wbgt: string; confianzaBaja: boolean } | null;
  /** Todo en una frase, para el lector de pantalla. */
  etiqueta: string;
}

const km = (m: number) => (m / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 });
const decimal = (n: number) => n.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Las filas de la ruta: un tramo, una fila, con la franja que le toca (o `null`). */
export function filasDeLaRuta(
  tramos: readonly TramoDeRuta[],
  salidaMs: number,
  franjas: ReadonlyArray<FranjaHoraria | null>,
  umbralCalorC: number = PARAMETROS_AJUSTE_CALOR_POR_DEFECTO.wbgtOptimoMax,
): FilaDeRuta[] {
  return tramos.map((t, i) => {
    const hora = fechaYHoraEnMadrid(salidaMs + t.desdeS * 1000).hora.replace(/^0(\d)/, "$1");
    const desdeKm = km(t.desdeM);
    const hastaKm = km(t.hastaM);
    const donde = `De ${hora}, km ${desdeKm} a ${hastaKm}`;
    const f = franjas[i] ?? null;
    if (!f) {
      return {
        clave: `${i}`,
        hora,
        desdeKm,
        hastaKm,
        subidaM: t.subidaM,
        sinPrevision: true,
        icono: null,
        temperatura: null,
        llueve: false,
        seca: false,
        lluviaPct: null,
        lluviaMm: null,
        viento: null,
        calor: null,
        etiqueta: `${donde}: sin previsión`,
      };
    }
    const seca = esSeca(f);
    const lluviaPct = seca === false && f.probLluviaPct != null ? `${Math.round(f.probLluviaPct)} %` : null;
    const lluviaMm = seca === false && (f.lluviaMm ?? 0) > 0 ? `${decimal(f.lluviaMm!)} mm` : null;
    const viento = vientoEnTramo(t.rumbo, f);
    const calor = f.wbgt && f.wbgt.c > umbralCalorC ? { wbgt: decimal(f.wbgt.c), confianzaBaja: f.wbgt.confianzaBaja } : null;
    const partes = [
      `${Math.round(f.temperaturaC)} grados`,
      seca === false ? `lluvia ${[lluviaPct, lluviaMm].filter(Boolean).join(", ") || "probable"}` : seca === true ? "seco" : "sin dato de lluvia",
      `viento ${viento.texto.toLowerCase()} ${Math.round(viento.kmh)} km/h${viento.rachaKmh != null ? `, rachas de ${Math.round(viento.rachaKmh)}` : ""}`,
      calor ? `calor, WBGT ${calor.wbgt}` : null,
    ].filter(Boolean);
    return {
      clave: `${i}`,
      hora,
      desdeKm,
      hastaKm,
      subidaM: t.subidaM,
      sinPrevision: false,
      icono: iconoDe(f.codigoTiempo, f.deDia),
      temperatura: `${Math.round(f.temperaturaC)}°`,
      llueve: seca === false,
      seca: seca === true,
      lluviaPct,
      lluviaMm,
      viento,
      calor,
      etiqueta: `${donde}: ${partes.join(", ")}`,
    };
  });
}

export interface ResumenDeLaRuta {
  /** «8–14°» · «12°». */
  temperaturas: string | null;
  /** «Seco» · «Llueve del km 12 al 30» · «Llueve a ratos» · «Llueve» · `null` sin dato. */
  lluvia: string | null;
  /** «De cara del km 0 al 25» · `null` si en ningún tramo es de cara. */
  deCara: string | null;
}

/** Lo que cabe en una línea sobre la tabla. */
export function resumenDeLaRuta(filas: readonly FilaDeRuta[]): ResumenDeLaRuta {
  const con = filas.filter((f) => !f.sinPrevision);
  const temps = con.map((f) => Number.parseInt(f.temperatura ?? "", 10)).filter(Number.isFinite);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const temperaturas = temps.length === 0 ? null : min === max ? `${min}°` : `${min}–${max}°`;

  const tramosDe = (si: (f: FilaDeRuta) => boolean) => {
    const out: { desde: string; hasta: string }[] = [];
    let abierto = false;
    for (const f of filas) {
      if (si(f)) {
        if (abierto) out.at(-1)!.hasta = f.hastaKm;
        else out.push({ desde: f.desdeKm, hasta: f.hastaKm });
        abierto = true;
      } else abierto = false;
    }
    return out;
  };

  let lluvia: string | null = null;
  const conDato = con.filter((f) => f.seca || f.llueve);
  if (conDato.length > 0) {
    const llueve = tramosDe((f) => f.llueve);
    if (llueve.length === 0) lluvia = "Seco";
    else if (conDato.every((f) => f.llueve)) lluvia = "Llueve";
    else if (llueve.length > 1) lluvia = "Llueve a ratos";
    else lluvia = `Llueve del km ${llueve[0].desde} al ${llueve[0].hasta}`;
  }

  const cara = tramosDe((f) => f.viento?.tipo === "de-cara");
  const deCara =
    cara.length === 0
      ? null
      : cara.length === 1 && !(cara[0].desde === filas[0]?.desdeKm && cara[0].hasta === filas.at(-1)?.hastaKm)
        ? `De cara del km ${cara[0].desde} al ${cara[0].hasta}`
        : cara.length === 1
          ? "De cara todo el rato"
          : "De cara a ratos";
  return { temperaturas, lluvia, deCara };
}
