/**
 * EL TIEMPO DE UN DÍA EN UNA LÍNEA — lo que pintan «Próximos días» en «Hoy»
 * (`components/meteo/dias-de-la-semana.tsx`) y la cabecera de cada día en la semana
 * del calendario (`components/meteo/tiempo-en-la-fila.tsx`): icono, máxima y
 * mínima, % de lluvia y el viento si es fuerte. La tira por horas del detalle
 * (`tiempo-de-la-sesion.ts`) es el detalle; esto, el resumen.
 *
 * Las reglas (decisiones del entrenador, 1-nov-2026):
 *   · MÁXIMA y MÍNIMA: de las 24 horas del día (la temperatura del día, no la
 *     de las horas útiles).
 *   · % DE LLUVIA: el MÁXIMO de las franjas útiles (6 a 22) — las mismas
 *     horas y la misma regla que la tira por horas (`franjasUtiles`,
 *     `REGLA_SECO_POR_DEFECTO`), para que un día con una franja al 60 % en la
 *     tira diga 60 %, nunca otra cifra. Si es HOY, solo las que quedan, como
 *     la tira. Sin probabilidad en ninguna franja, `null` («sin dato», no 0 %).
 *     `llueve` dice si alguna franja útil pasa la regla de «no seco»: es lo
 *     que pinta el % y el icono en azul, igual que en la tira.
 *   · ICONO: el de la PEOR franja útil, por gravedad (tormenta > nieve >
 *     lluvia > llovizna > niebla > nubes > intervalos > sol), no el de las 12 a
 *     ciegas: una tarde de lluvia no puede salir con sol. Una franja que la
 *     regla da por SECA no aporta icono de precipitación (cuenta como nubes):
 *     si no, un día al 20 % saldría con nube de lluvia y el % diría que es
 *     seco (visto con el dato real del 7-nov en Alcobendas, código 51 al 20 %).
 *     Siempre en su versión de día (sin luna: es el día entero).
 *   · VIENTO: el de la franja útil más fuerte si pasa `VIENTO_RELEVANTE`
 *     (`vientoRelevante`, la misma regla de la tarjeta); si no, `null`.
 *
 * PURO, con su test al lado.
 */
import { cardinalDe } from "./cardinal";
import type { FranjaHoraria } from "./prevision-del-dia";
import {
  iconoDe,
  VIENTO_RELEVANTE,
  vientoRelevante,
  type IconoDelTiempo,
  type VientoDelDia,
} from "./tiempo-de-la-sesion";
import { esSeca, franjasUtiles, REGLA_SECO_POR_DEFECTO, type ReglaSeco } from "./ventanas-secas";

export interface ResumenDelDia {
  fecha: string;
  icono: IconoDelTiempo | null;
  maxC: number;
  minC: number;
  /** El máximo de las franjas útiles; `null` = sin dato. */
  probLluviaPct: number | null;
  /** Alguna franja útil no es seca: el % y el icono van en el color de la lluvia. */
  llueve: boolean;
  viento: VientoDelDia | null;
}

/** De menos a más grave: el icono del día es el de la franja más alta aquí. */
const GRAVEDAD: readonly IconoDelTiempo[] = [
  "sol",
  "sol-nubes",
  "nubes",
  "niebla",
  "llovizna",
  "lluvia",
  "nieve",
  "tormenta",
];

/** Cómo se dice cada icono en el nombre accesible. */
export const ICONO_DICHO: Record<IconoDelTiempo, string> = {
  sol: "soleado",
  luna: "despejado",
  "sol-nubes": "intervalos de nubes",
  "luna-nubes": "intervalos de nubes",
  nubes: "nublado",
  niebla: "niebla",
  llovizna: "llovizna",
  lluvia: "lluvia",
  nieve: "nieve",
  tormenta: "tormenta",
};

/**
 * Las franjas de un día → su resumen. `ahoraIso` solo si el día es hoy (cuentan
 * las horas que quedan, como en la tira). `null` si el día no trae franjas.
 */
export function resumenDelDia(
  fecha: string,
  franjas: readonly FranjaHoraria[],
  ahoraIso: string | null = null,
  regla: ReglaSeco = REGLA_SECO_POR_DEFECTO,
): ResumenDelDia | null {
  if (franjas.length === 0) return null;
  const temps = franjas.map((f) => f.temperaturaC);
  const utiles = franjasUtiles(franjas, ahoraIso, regla);

  const probs = utiles.map((f) => f.probLluviaPct).filter((p): p is number => p != null);
  let peor = -1;
  const PRIMERA_PRECIPITACION = GRAVEDAD.indexOf("llovizna");
  for (const f of utiles) {
    if (f.codigoTiempo == null) continue;
    let i = GRAVEDAD.indexOf(iconoDe(f.codigoTiempo, true) ?? "sol");
    if (i >= PRIMERA_PRECIPITACION && esSeca(f, regla) === true) i = GRAVEDAD.indexOf("nubes");
    if (i > peor) peor = i;
  }

  return {
    fecha,
    icono: peor >= 0 ? GRAVEDAD[peor] : null,
    maxC: Math.max(...temps),
    minC: Math.min(...temps),
    probLluviaPct: probs.length > 0 ? Math.max(...probs) : null,
    llueve: utiles.some((f) => esSeca(f, regla) === false),
    viento: vientoRelevante(utiles),
  };
}

/** «Martes 3: soleado, máxima 15, mínima 4, lluvia 0 %, viento del noreste 22 km/h». */
export function etiquetaDelResumen(r: ResumenDelDia, nombreDelDia: string): string {
  const partes = [
    r.icono ? ICONO_DICHO[r.icono] : null,
    `máxima ${Math.round(r.maxC)}`,
    `mínima ${Math.round(r.minC)}`,
    r.probLluviaPct != null ? `lluvia ${Math.round(r.probLluviaPct)} %` : "sin dato de lluvia",
    r.viento
      ? `viento del ${cardinalDe(r.viento.dirGrados)} ${Math.round(r.viento.kmh)} km/h` +
        (r.viento.rachaKmh != null ? `, rachas de ${Math.round(r.viento.rachaKmh)}` : "")
      : null,
  ].filter(Boolean);
  return `${nombreDelDia}: ${partes.join(", ")}`;
}

/**
 * La cifra del viento que cabe en la columna de un día (km/h, sin unidad): la
 * media si ella es la fuerte; si solo lo son las rachas, la racha. El nombre
 * accesible lo dice entero (`etiquetaDelResumen`).
 */
export function vientoCorto(v: VientoDelDia): string {
  return String(Math.round(v.kmh >= VIENTO_RELEVANTE.kmh || v.rachaKmh == null ? v.kmh : v.rachaKmh));
}

/** La franja que contiene `ahoraIso` (la de la hora actual), o `null` si no está en estas. */
export function franjaDeAhora(franjas: readonly FranjaHoraria[], ahoraIso: string): FranjaHoraria | null {
  const t = Date.parse(ahoraIso);
  return franjas.find((f) => t >= Date.parse(f.inicioUtc) && t < Date.parse(f.inicioUtc) + 3_600_000) ?? null;
}
