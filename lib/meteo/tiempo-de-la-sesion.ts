/**
 * LO QUE PINTA LA TARJETA DEL TIEMPO DE LA SESIÓN, YA MASTICADO — de las
 * franjas del día (`prevision-del-dia.ts`) a frases y celdas. La tarjeta
 * (`components/meteo/tarjeta-del-tiempo.tsx`) solo pinta esto.
 *
 * En este orden: las ventanas secas en una línea (`ventanas-secas.ts`), la
 * tira por horas (solo las horas útiles y, si es hoy, las que quedan) y el
 * viento SOLO si es relevante. La tira (retoques del 1-nov-2026): hora e
 * icono por celda; el % de lluvia SOLO en las horas que llueven (`lluvia`
 * `null` en las secas: no se repite «0 %»); la temperatura como CURVA
 * (`curva`), con su máxima y su mínima escritas; las horas secas como una raya
 * fina encima (`seca`); y el amanecer y el atardecer marcados
 * (`marcasDeLuz`, de `luz-del-dia.ts`).
 *
 * El viento relevante (≥ 15 km/h o rachas ≥ 30) es un valor elegido por
 * nosotros, no de literatura; está en `VIENTO_RELEVANTE`. El texto del rumbo
 * es el de «Dónde entrenar» (`cardinalDe`): una sola forma de decir el viento.
 *
 * PURO, con su test al lado.
 */
import { cardinalDe } from "./cardinal";

import { horaEnMadrid, posicionEnLasFranjas, type LuzDelDia } from "./luz-del-dia";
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
  /** «60 %» (o «1,2 mm» si no hay probabilidad) SOLO si la franja llueve; `null` si es seca o no se sabe. */
  lluvia: string | null;
  /** La franja pasa la regla de lluvia (se pinta en azul). */
  llueve: boolean;
  /** La franja es seca (se marca). */
  seca: boolean;
  /** La temperatura, para la curva. */
  temperaturaC: number;
  /** Para el lector de pantalla: «7:00, 20 % de lluvia, 12 grados». */
  etiqueta: string;
}

/** La curva de temperatura de la tira: sus extremos, ya escritos. */
export interface CurvaDeTemperatura {
  /** Índice (en `horas`) y texto («15°») de la máxima y de la mínima. */
  max: { i: number; texto: string };
  min: { i: number; texto: string };
}

/** Amanecer o atardecer sobre la tira: su posición como fracción (0..1) del ancho y su hora. */
export interface MarcaDeLuz {
  tipo: "amanecer" | "atardecer";
  /** 0 = el borde izquierdo de la primera celda; 1 = el derecho de la última. */
  posicion: number;
  /** «7:45». */
  hora: string;
}

/**
 * El sitio del dato, con UNA forma en todas las pantallas: «En Alcobendas» con
 * la localidad guardada, «Donde estás» con el GPS.
 */
export function textoDelSitio(localidad: string | null): string {
  return localidad ? `En ${localidad}` : "Donde estás";
}

export type VistaDelTiempo =
  | {
      estado: "ok";
      /** «En Alcobendas» · «Donde estás» (`textoDelSitio`). */
      sitio: string;
      /** La línea de las ventanas secas. */
      resumen: string;
      horas: HoraDelTiempo[];
      /** `null` si no hay horas. */
      curva: CurvaDeTemperatura | null;
      marcasDeLuz: MarcaDeLuz[];
      /** `null` = el viento no es relevante ese día. */
      viento: string | null;
    }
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

/**
 * El cielo de un código WMO en palabras, como lo dice una app del tiempo
 * («Despejado», «Lluvia débil», «Chubascos»…): la cabecera de la vista «El
 * tiempo». Mismo código que `iconoDe`, con la intensidad que el icono no
 * dice. `null` sin código.
 */
export function palabrasDelCodigo(codigo: number | null): string | null {
  if (codigo == null) return null;
  if (codigo === 0) return "Despejado";
  if (codigo === 1) return "Casi despejado";
  if (codigo === 2) return "Intervalos de nubes";
  if (codigo === 3) return "Cubierto";
  if (codigo === 45 || codigo === 48) return "Niebla";
  if (codigo === 51) return "Llovizna débil";
  if (codigo === 53) return "Llovizna";
  if (codigo === 55) return "Llovizna intensa";
  if (codigo === 56 || codigo === 57) return "Llovizna helada";
  if (codigo === 61) return "Lluvia débil";
  if (codigo === 63) return "Lluvia";
  if (codigo === 65) return "Lluvia fuerte";
  if (codigo === 66 || codigo === 67) return "Lluvia helada";
  if (codigo === 71) return "Nieve débil";
  if (codigo === 73 || codigo === 77) return "Nieve";
  if (codigo === 75) return "Nieve fuerte";
  if (codigo === 80) return "Chubascos débiles";
  if (codigo === 81) return "Chubascos";
  if (codigo === 82) return "Chubascos fuertes";
  if (codigo === 85 || codigo === 86) return "Chubascos de nieve";
  if (codigo === 95) return "Tormenta";
  if (codigo >= 96) return "Tormenta con granizo";
  return "Nubes";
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

/** Lo que se escribe de la lluvia de una franja que llueve: el %, o los mm si no hay %. */
export function textoDeLluviaDe(f: FranjaHoraria): string {
  if (f.probLluviaPct != null) return `${Math.round(f.probLluviaPct)} %`;
  return `${(f.lluviaMm ?? 0).toLocaleString("es-ES", { maximumFractionDigits: 1 })} mm`;
}

export function vistaDelTiempo(
  franjas: readonly FranjaHoraria[],
  opciones: { ahoraIso: string | null; sitio: string; luz?: LuzDelDia | null; regla?: ReglaSeco },
): VistaDelTiempo {
  const regla = opciones.regla ?? REGLA_SECO_POR_DEFECTO;
  const utiles = franjasUtiles(franjas, opciones.ahoraIso, regla);
  const horas = utiles.map((f): HoraDelTiempo => {
    const seca = esSeca(f, regla);
    const lluvia = seca === false ? textoDeLluviaDe(f) : null;
    const dichoLluvia = seca === false ? `${lluvia} de lluvia` : seca === true ? "seco" : "sin dato de lluvia";
    return {
      clave: f.inicioUtc,
      hora: String(f.horaLocal).padStart(2, "0"),
      icono: iconoDe(f.codigoTiempo, f.deDia),
      lluvia,
      llueve: seca === false,
      seca: seca === true,
      temperaturaC: f.temperaturaC,
      etiqueta: `${f.horaLocal}:00, ${dichoLluvia}, ${Math.round(f.temperaturaC)} grados`,
    };
  });

  let curva: CurvaDeTemperatura | null = null;
  if (horas.length > 0) {
    let iMax = 0;
    let iMin = 0;
    horas.forEach((h, i) => {
      if (h.temperaturaC > horas[iMax].temperaturaC) iMax = i;
      if (h.temperaturaC < horas[iMin].temperaturaC) iMin = i;
    });
    curva = {
      max: { i: iMax, texto: `${Math.round(horas[iMax].temperaturaC)}°` },
      min: { i: iMin, texto: `${Math.round(horas[iMin].temperaturaC)}°` },
    };
  }

  const marcasDeLuz: MarcaDeLuz[] = [];
  if (opciones.luz && utiles.length > 0) {
    for (const [tipo, instante] of [
      ["amanecer", opciones.luz.amanecerUtc],
      ["atardecer", opciones.luz.atardecerUtc],
    ] as const) {
      const pos = posicionEnLasFranjas(instante, utiles);
      if (pos != null) marcasDeLuz.push({ tipo, posicion: pos / utiles.length, hora: horaEnMadrid(instante) });
    }
  }

  return {
    estado: "ok",
    sitio: opciones.sitio,
    resumen: textoDeLaLectura(ventanasSecas(franjas, opciones.ahoraIso, regla)),
    horas,
    curva,
    marcasDeLuz,
    viento: textoDelViento(utiles),
  };
}
