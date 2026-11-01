/**
 * LO QUE PINTA LA TARJETA DEL TIEMPO DE LA SESIÓN, YA MASTICADO — de las
 * franjas del día (`prevision-del-dia.ts`) a frases y celdas. La tarjeta
 * (`components/meteo/tarjeta-del-tiempo.tsx`) solo pinta esto.
 *
 * En este orden: las ventanas secas en una línea (`ventanas-secas.ts`), la
 * tira por horas (hora, icono, % de lluvia, temperatura; solo las horas útiles
 * y, si es hoy, las que quedan) y el viento SOLO si es relevante.
 *
 * El viento relevante (≥ 15 km/h o rachas ≥ 30) es un valor elegido por
 * nosotros, no de literatura; está en `VIENTO_RELEVANTE`. El texto del rumbo
 * es el de «Dónde entrenar» (`cardinalDe`): una sola forma de decir el viento.
 *
 * PURO, con su test al lado.
 */
import { cardinalDe } from "./cardinal";

import type { FranjaHoraria } from "./prevision-del-dia";
import {
  esSeca,
  franjasUtiles,
  REGLA_SECO_POR_DEFECTO,
  textoDeLaLectura,
  ventanasSecas,
  type ReglaSeco,
} from "./ventanas-secas";

export const VIENTO_RELEVANTE = { kmh: 15, rachaKmh: 30 };

export type IconoDelTiempo =
  | "sol"
  | "luna"
  | "sol-nubes"
  | "luna-nubes"
  | "nubes"
  | "niebla"
  | "llovizna"
  | "lluvia"
  | "nieve"
  | "tormenta";

export interface HoraDelTiempo {
  /** El inicio UTC: clave estable de la celda. */
  clave: string;
  /** «07». */
  hora: string;
  icono: IconoDelTiempo | null;
  /** «20 %» · «—» sin dato. */
  lluvia: string;
  /** La franja pasa la regla de lluvia (se pinta en azul). */
  llueve: boolean;
  /** La franja es seca (se marca). */
  seca: boolean;
  /** «12°». */
  temperatura: string;
  /** Para el lector de pantalla: «7:00, 20 % de lluvia, 12 grados». */
  etiqueta: string;
}

export type VistaDelTiempo =
  | {
      estado: "ok";
      /** «en Alcobendas» · «donde estás». */
      sitio: string;
      /** La línea de las ventanas secas. */
      resumen: string;
      horas: HoraDelTiempo[];
      /** `null` = el viento no es relevante ese día. */
      viento: string | null;
    }
  /** Sin localidad guardada (y sin GPS pedido): se le ofrece guardarla. */
  | { estado: "sin-localidad" }
  /** Open-Meteo falló: se dice, no se deja un hueco mudo. */
  | { estado: "error" };

/** Código WMO → icono. `deDia` falso cambia el sol por la luna. */
export function iconoDe(codigo: number | null, deDia: boolean | null): IconoDelTiempo | null {
  if (codigo == null) return null;
  const noche = deDia === false;
  if (codigo === 0) return noche ? "luna" : "sol";
  if (codigo === 1 || codigo === 2) return noche ? "luna-nubes" : "sol-nubes";
  if (codigo === 3) return "nubes";
  if (codigo === 45 || codigo === 48) return "niebla";
  if (codigo >= 51 && codigo <= 57) return "llovizna";
  if ((codigo >= 61 && codigo <= 67) || (codigo >= 80 && codigo <= 82)) return "lluvia";
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) return "nieve";
  if (codigo >= 95) return "tormenta";
  return "nubes";
}

export interface VientoDelDia {
  /** El de la franja más fuerte, km/h. */
  kmh: number;
  /** La racha más fuerte de las franjas; `null` si no llega al umbral. */
  rachaKmh: number | null;
  /** De dónde viene (el de la franja más fuerte). */
  dirGrados: number;
}

/**
 * El viento de unas franjas si es relevante (`VIENTO_RELEVANTE`): el de la
 * franja más fuerte y la racha mayor. `null` si no lo es. Lo usan la tarjeta
 * por horas (`textoDelViento`) y el resumen por días (`resumen-del-dia.ts`).
 */
export function vientoRelevante(franjas: readonly FranjaHoraria[]): VientoDelDia | null {
  if (franjas.length === 0) return null;
  const masFuerte = franjas.reduce((a, b) => (b.vientoKmh > a.vientoKmh ? b : a));
  const racha = Math.max(...franjas.map((f) => f.rachaKmh ?? 0));
  if (masFuerte.vientoKmh < VIENTO_RELEVANTE.kmh && racha < VIENTO_RELEVANTE.rachaKmh) return null;
  return {
    kmh: masFuerte.vientoKmh,
    rachaKmh: racha >= VIENTO_RELEVANTE.rachaKmh ? racha : null,
    dirGrados: masFuerte.vientoDirGrados,
  };
}

/** «Viento del oeste, 22 km/h, rachas de 41» o `null` si no es relevante. */
export function textoDelViento(franjas: readonly FranjaHoraria[]): string | null {
  const v = vientoRelevante(franjas);
  if (!v) return null;
  const base = `Viento del ${cardinalDe(v.dirGrados)}, ${Math.round(v.kmh)} km/h`;
  return v.rachaKmh != null ? `${base}, rachas de ${Math.round(v.rachaKmh)}` : base;
}

export function vistaDelTiempo(
  franjas: readonly FranjaHoraria[],
  opciones: { ahoraIso: string | null; sitio: string; regla?: ReglaSeco },
): VistaDelTiempo {
  const regla = opciones.regla ?? REGLA_SECO_POR_DEFECTO;
  const utiles = franjasUtiles(franjas, opciones.ahoraIso, regla);
  const horas = utiles.map((f): HoraDelTiempo => {
    const seca = esSeca(f, regla);
    const lluvia = f.probLluviaPct != null ? `${Math.round(f.probLluviaPct)} %` : "—";
    const temperatura = `${Math.round(f.temperaturaC)}°`;
    return {
      clave: f.inicioUtc,
      hora: String(f.horaLocal).padStart(2, "0"),
      icono: iconoDe(f.codigoTiempo, f.deDia),
      lluvia,
      llueve: seca === false,
      seca: seca === true,
      temperatura,
      etiqueta: `${f.horaLocal}:00, ${f.probLluviaPct != null ? `${lluvia} de lluvia` : "sin dato de lluvia"}, ${Math.round(f.temperaturaC)} grados`,
    };
  });
  return {
    estado: "ok",
    sitio: opciones.sitio,
    resumen: textoDeLaLectura(ventanasSecas(franjas, opciones.ahoraIso, regla)),
    horas,
    viento: textoDelViento(utiles),
  };
}
