/**
 * LA COMPARATIVA DE UNA RUTA — 2 a 4 sitios (guardados o buscados) en un día
 * de la previsión, una fila por sitio y una columna por hora útil (6-22; hoy,
 * las que quedan), para ver de un vistazo DÓNDE y CUÁNDO llueve en la ruta
 * (decisión del 1-nov-2026, encargo 5). La pinta
 * `components/meteo/tabla-comparativa.tsx`.
 *
 * Cada celda, con los MISMOS criterios que la tira por horas
 * (`tiempo-de-la-sesion.ts`): el icono; el % de lluvia SOLO si la franja no es
 * seca (`esSeca`); la raya fina de lo seco; y el viento, con su flecha y su
 * racha, SOLO cuando es relevante en esa hora (`VIENTO_RELEVANTE`).
 *
 * Las columnas se alinean por INSTANTE (el inicio UTC de la franja), no por la
 * hora escrita: todos los sitios son de España peninsular o insular, pero el
 * día del cambio de hora tiene dos «02» y una hora repetida no puede mezclar
 * datos de dos instantes. Si a un sitio le falta una hora, su celda va vacía
 * (`null`), nunca se rellena con la de otro.
 *
 * PURO, con su test al lado. Vale en el cliente.
 */
import { cardinalDe } from "./cardinal";
import type { FranjaHoraria } from "./prevision-del-dia";
import { iconoDe, textoDeLluviaDe, VIENTO_RELEVANTE, type IconoDelTiempo } from "./tiempo-de-la-sesion";
import {
  esSeca,
  franjasUtiles,
  REGLA_SECO_POR_DEFECTO,
  textoDeLaLectura,
  ventanasSecas,
  type ReglaSeco,
} from "./ventanas-secas";

/** Como mucho, los sitios de una comparativa; y como poco. */
export const MAX_COMPARADOS = 4;
export const MIN_COMPARADOS = 2;

export interface CeldaComparada {
  icono: IconoDelTiempo | null;
  /** «60 %» (o «1,2 mm») SOLO si llueve. */
  lluvia: string | null;
  llueve: boolean;
  seca: boolean;
  /** Solo si es relevante en esa hora. */
  viento: { kmh: number; rachaKmh: number | null; flechaGrados: number } | null;
  /** «Alcobendas, 14:00: lluvia 60 %, viento del oeste 22 km/h, rachas de 35». */
  etiqueta: string;
}

export interface FilaComparada {
  nombre: string;
  /** «Seco de 6 a 10» · «Sin horas secas»: lo de la tira, en una línea. */
  resumen: string;
  /** Una por columna; `null` si a ese sitio le falta esa hora. */
  celdas: (CeldaComparada | null)[];
}

export interface Comparativa {
  columnas: { clave: string; hora: string }[];
  filas: FilaComparada[];
}

function celda(nombre: string, f: FranjaHoraria, regla: ReglaSeco): CeldaComparada {
  const seca = esSeca(f, regla);
  const lluvia = seca === false ? textoDeLluviaDe(f) : null;
  const racha = f.rachaKmh;
  const relevante = f.vientoKmh >= VIENTO_RELEVANTE.kmh || (racha ?? 0) >= VIENTO_RELEVANTE.rachaKmh;
  const viento = relevante
    ? { kmh: f.vientoKmh, rachaKmh: racha, flechaGrados: (f.vientoDirGrados + 180) % 360 }
    : null;
  const partes = [
    seca === false ? `lluvia ${lluvia}` : seca === true ? "seco" : "sin dato de lluvia",
    viento
      ? `viento del ${cardinalDe(f.vientoDirGrados)} ${Math.round(f.vientoKmh)} km/h${racha != null ? `, rachas de ${Math.round(racha)}` : ""}`
      : null,
  ].filter(Boolean);
  return {
    icono: iconoDe(f.codigoTiempo, f.deDia),
    lluvia,
    llueve: seca === false,
    seca: seca === true,
    viento,
    etiqueta: `${nombre}, ${f.horaLocal}:00: ${partes.join(", ")}`,
  };
}

export function comparativa(
  sitios: ReadonlyArray<{ nombre: string; franjas: readonly FranjaHoraria[] }>,
  ahoraIso: string | null,
  regla: ReglaSeco = REGLA_SECO_POR_DEFECTO,
): Comparativa {
  const utilesPorSitio = sitios.map((s) => franjasUtiles(s.franjas, ahoraIso, regla));
  const horaDe = new Map<string, number>();
  for (const utiles of utilesPorSitio) for (const f of utiles) if (!horaDe.has(f.inicioUtc)) horaDe.set(f.inicioUtc, f.horaLocal);
  const claves = [...horaDe.keys()].sort((a, b) => Date.parse(a) - Date.parse(b));

  return {
    columnas: claves.map((clave) => ({ clave, hora: String(horaDe.get(clave)).padStart(2, "0") })),
    filas: sitios.map((s, i) => {
      const porInstante = new Map(utilesPorSitio[i].map((f) => [f.inicioUtc, f]));
      return {
        nombre: s.nombre,
        resumen: textoDeLaLectura(ventanasSecas(s.franjas, ahoraIso, regla)),
        celdas: claves.map((clave) => {
          const f = porInstante.get(clave);
          return f ? celda(s.nombre, f, regla) : null;
        }),
      };
    }),
  };
}
