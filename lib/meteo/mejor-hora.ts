/**
 * LA MEJOR HORA PARA UNA SESIÓN AL AIRE LIBRE — la franja del día que mejor
 * le encaja, para la vista completa del tiempo (`/tiempo/[fecha]`), en texto
 * («Rodaje largo: mejor de 11 a 13») y como banda en la gráfica.
 *
 * ES UNA REGLA NUESTRA, NO DE LITERATURA (decisión del entrenador, 1-nov-2026).
 * Todas sus cifras están en `MEJOR_HORA`, con nombre:
 *   1. Candidatas: las franjas CON LUZ (`esFranjaDeLuz`: entre amanecer y
 *      atardecer) dentro de las horas útiles y, si es hoy, solo las que
 *      quedan (`franjasUtiles`, la misma regla de la tira). La ventana dura lo
 *      que la sesión, redondeado a horas; sin duración, `duracionPorDefectoH`.
 *   2. Descartadas: las ventanas con alguna hora NO seca (`esSeca` de
 *      `ventanas-secas.ts`; sin dato tampoco cuenta como seca).
 *   3. Entre las que quedan, primero la de MENOS FRÍO: si alguna hora de la
 *      ventana baja de `umbralFrioC`, cuenta lo que le falta a la más fría,
 *      en escalones de `toleranciaFrioC` (añadido el 1-nov a petición suya: sin
 *      esto, en invierno salía la mañana en calma, que es la hora más fría —
 *      Alcobendas 3-nov: de 8 a 9 a 4,6 °C con 14 °C a las 14). Después la de
 *      MENOS VIENTO (la racha mayor de la ventana,
 *      o el viento medio si no hay racha), en escalones de
 *      `toleranciaVientoKmh`; en CARRERA y si ese día hay calor (alguna hora
 *      candidata pasa `umbralCalorWbgtC`, el mismo umbral del aviso de calor
 *      de «Hoy»), después el MENOR WBGT en escalones de `toleranciaWbgtC`; a
 *      igualdad, la más TEMPRANA.
 *   4. Si ninguna ventana es seca: se dice («Ninguna hora seca con luz») y se
 *      enseña la MENOS MALA marcada como tal (menor probabilidad máxima; luego
 *      menos mm; luego la más temprana). Nunca se presenta como buena.
 *   5. Si no cabe ninguna ventana con luz (hoy ya de noche, o una sesión más
 *      larga que el día): `sin-hueco`, y se dice.
 *
 * PURO, con su test al lado.
 */
import { PARAMETROS_AJUSTE_CALOR_POR_DEFECTO } from "./ajuste-ritmo";
import { esFranjaDeLuz, type LuzDelDia } from "./luz-del-dia";
import type { FranjaHoraria } from "./prevision-del-dia";
import { esSeca, franjasUtiles, REGLA_SECO_POR_DEFECTO, type ReglaSeco } from "./ventanas-secas";

export const MEJOR_HORA = {
  /** Sin duración planificada, la ventana es de 1 h. */
  duracionPorDefectoH: 1,
  /** Por debajo de esta temperatura del aire, una hora cuenta como fría. Valor nuestro, no de literatura. */
  umbralFrioC: 8,
  /** Dos ventanas cuyo frío difiere menos que esto empatan en frío. */
  toleranciaFrioC: 2,
  /** Dos ventanas cuyo viento difiere menos que esto empatan en viento. */
  toleranciaVientoKmh: 5,
  /** Dos ventanas cuyo WBGT difiere menos que esto empatan en calor. */
  toleranciaWbgtC: 1,
  /** El calor cuenta desde aquí: el techo del rango óptimo del aviso de calor de «Hoy». */
  umbralCalorWbgtC: PARAMETROS_AJUSTE_CALOR_POR_DEFECTO.wbgtOptimoMax,
} as const;

export interface SesionParaMejorHora {
  /** «Ciclismo · Rodaje largo». */
  titulo: string;
  /** Duración planificada; `null` = sin dato. */
  duracionS: number | null;
  /** La carrera mira además el calor (WBGT). */
  esCarrera: boolean;
}

export interface MejorHora {
  titulo: string;
  estado: "buena" | "menos-mala" | "sin-hueco";
  /** Hora local de inicio y de fin («de 11 a 13»); `null` en `sin-hueco`. */
  desde: number | null;
  hasta: number | null;
  /** La ventana en instantes UTC, para la banda de la gráfica. */
  desdeUtc: string | null;
  hastaUtc: string | null;
  /** Sin el título: «mejor de 11 a 13» · «ninguna hora seca con luz; la menos mala, de 9 a 10». */
  detalle: string;
  /** «Rodaje largo: mejor de 11 a 13» · «…: ninguna hora seca con luz; la menos mala, de 9 a 10». */
  texto: string;
}

const HORA_MS = 3_600_000;

function horasDe(duracionS: number | null): number {
  if (duracionS == null || !Number.isFinite(duracionS) || duracionS <= 0) return MEJOR_HORA.duracionPorDefectoH;
  return Math.max(1, Math.round(duracionS / 3600));
}

/** Las franjas en tramos de horas SEGUIDAS (un hueco en la serie corta el tramo). */
function tramosSeguidos(franjas: readonly FranjaHoraria[]): FranjaHoraria[][] {
  const tramos: FranjaHoraria[][] = [];
  for (const f of franjas) {
    const ultimo = tramos.at(-1);
    const previa = ultimo?.at(-1);
    if (ultimo && previa && Date.parse(f.inicioUtc) - Date.parse(previa.inicioUtc) === HORA_MS) ultimo.push(f);
    else tramos.push([f]);
  }
  return tramos;
}

const viento = (v: readonly FranjaHoraria[]) => Math.max(...v.map((f) => f.rachaKmh ?? f.vientoKmh));
const wbgtMax = (v: readonly FranjaHoraria[]) => Math.max(...v.map((f) => f.wbgt?.c ?? -Infinity));
/** Lo que le falta a la hora más fría de la ventana para llegar a `umbralFrioC` (0 si ninguna baja). */
const frio = (v: readonly FranjaHoraria[]) => Math.max(0, MEJOR_HORA.umbralFrioC - Math.min(...v.map((f) => f.temperaturaC)));
const probMax = (v: readonly FranjaHoraria[]) => Math.max(...v.map((f) => f.probLluviaPct ?? 100));
const mm = (v: readonly FranjaHoraria[]) => v.reduce((s, f) => s + (f.lluviaMm ?? 0), 0);

export function mejorHora(
  franjas: readonly FranjaHoraria[],
  luz: LuzDelDia | null,
  ahoraIso: string | null,
  sesion: SesionParaMejorHora,
  regla: ReglaSeco = REGLA_SECO_POR_DEFECTO,
): MejorHora {
  // Con luz: por amanecer/atardecer; sin ese dato, por `deDia` del proveedor.
  const candidatas = franjasUtiles(franjas, ahoraIso, regla).filter((f) => esFranjaDeLuz(f.inicioUtc, luz) ?? f.deDia !== false);
  const n = horasDe(sesion.duracionS);
  const ventanas = tramosSeguidos(candidatas).flatMap((t) =>
    t.length < n ? [] : Array.from({ length: t.length - n + 1 }, (_, i) => t.slice(i, i + n)),
  );

  if (ventanas.length === 0) {
    const detalle = `no ${ahoraIso ? "quedan" : "hay"} ${n > 1 ? `${n} horas seguidas` : "horas"} con luz`;
    return {
      titulo: sesion.titulo,
      estado: "sin-hueco",
      desde: null,
      hasta: null,
      desdeUtc: null,
      hastaUtc: null,
      detalle,
      texto: `${sesion.titulo}: ${detalle}`,
    };
  }

  const secas = ventanas.filter((v) => v.every((f) => esSeca(f, regla) === true));
  const hayCalor = sesion.esCarrera && candidatas.some((f) => (f.wbgt?.c ?? -Infinity) > MEJOR_HORA.umbralCalorWbgtC);
  const escalon = (x: number, paso: number) => Math.floor(x / paso);

  let elegida: FranjaHoraria[];
  if (secas.length > 0) {
    elegida = [...secas].sort(
      (a, b) =>
        Math.ceil(frio(a) / MEJOR_HORA.toleranciaFrioC) - Math.ceil(frio(b) / MEJOR_HORA.toleranciaFrioC) ||
        escalon(viento(a), MEJOR_HORA.toleranciaVientoKmh) - escalon(viento(b), MEJOR_HORA.toleranciaVientoKmh) ||
        (hayCalor ? escalon(wbgtMax(a), MEJOR_HORA.toleranciaWbgtC) - escalon(wbgtMax(b), MEJOR_HORA.toleranciaWbgtC) : 0) ||
        Date.parse(a[0].inicioUtc) - Date.parse(b[0].inicioUtc),
    )[0];
  } else {
    elegida = [...ventanas].sort(
      (a, b) => probMax(a) - probMax(b) || mm(a) - mm(b) || Date.parse(a[0].inicioUtc) - Date.parse(b[0].inicioUtc),
    )[0];
  }

  const desde = elegida[0].horaLocal;
  const hasta = elegida[elegida.length - 1].horaLocal + 1;
  const desdeUtc = elegida[0].inicioUtc;
  const hastaUtc = new Date(Date.parse(elegida[elegida.length - 1].inicioUtc) + HORA_MS).toISOString();
  return secas.length > 0
    ? {
        titulo: sesion.titulo,
        estado: "buena",
        desde,
        hasta,
        desdeUtc,
        hastaUtc,
        detalle: `mejor de ${desde} a ${hasta}`,
        texto: `${sesion.titulo}: mejor de ${desde} a ${hasta}`,
      }
    : {
        titulo: sesion.titulo,
        estado: "menos-mala",
        desde,
        hasta,
        desdeUtc,
        hastaUtc,
        detalle: `ninguna hora seca con luz; la menos mala, de ${desde} a ${hasta}`,
        texto: `${sesion.titulo}: ninguna hora seca con luz; la menos mala, de ${desde} a ${hasta}`,
      };
}
