/**
 * LA COMPARATIVA DE UNA RUTA — 2 a 4 sitios (guardados o buscados) en un día
 * de la previsión, una fila por sitio y una columna por hora útil (6-22; hoy,
 * las que quedan), para ver de un vistazo DÓNDE y CUÁNDO llueve en la ruta
 * (decisión del 1-nov-2026, encargo 5). La pinta
 * `components/meteo/tabla-comparativa.tsx`.
 *
 * Cada celda, con los MISMOS criterios que la tira por horas
 * (`tiempo-de-la-sesion.ts`): el icono y la temperatura; el % y los mm de
 * lluvia SOLO si la franja no es seca (`esSeca`); la raya fina de lo seco; y
 * el viento, con su flecha y su racha, SOLO cuando es relevante en esa hora
 * (`VIENTO_RELEVANTE`). La tabla pinta lo mismo en sus dos formas (en el
 * móvil, las horas en filas y los sitios en columnas; en el iPad y el
 * escritorio, al revés).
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
  /** «15°». */
  temperatura: string;
  /** «60 %» SOLO si llueve (y hay probabilidad). */
  lluviaPct: string | null;
  /** «1,2 mm» SOLO si llueve y cae algo. */
  lluviaMm: string | null;
  llueve: boolean;
  seca: boolean;
  /** Solo si es relevante en esa hora. */
  viento: { kmh: number; rachaKmh: number | null; flechaGrados: number } | null;
  /** «Alcobendas, 14:00: 15 grados, lluvia 60 %, 1,2 mm, viento del oeste 22 km/h, rachas de 35». */
  etiqueta: string;
}

/** El resumen de una fila en una palabra o dos, para la cabecera estrecha del móvil. */
export interface ResumenCorto {
  tipo: "seco" | "llueve" | "a-ratos" | "sin-dato";
  /** «Seco» · «Llueve» · «Llueve 14–18» · «A ratos» · «Sin dato». */
  texto: string;
}

export interface FilaComparada {
  nombre: string;
  /** «Seco de 6 a 10» · «Sin horas secas»: lo de la tira, en una línea (el nombre accesible). */
  resumen: string;
  /** Lo mismo, corto: lo que se ve en la cabecera de la columna. */
  corto: ResumenCorto;
  /** Una por columna; `null` si a ese sitio le falta esa hora. */
  celdas: (CeldaComparada | null)[];
}

export interface Comparativa {
  columnas: { clave: string; hora: string }[];
  filas: FilaComparada[];
}

function celda(nombre: string, f: FranjaHoraria, regla: ReglaSeco): CeldaComparada {
  const seca = esSeca(f, regla);
  const lluviaPct = seca === false && f.probLluviaPct != null ? `${Math.round(f.probLluviaPct)} %` : null;
  const lluviaMm =
    seca === false && (f.lluviaMm ?? 0) > 0
      ? `${f.lluviaMm!.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mm`
      : null;
  // Sin % ni mm (llueve por el código), al menos lo que dice la tira.
  const dichoLluvia = [lluviaPct, lluviaMm].filter(Boolean).join(", ") || textoDeLluviaDe(f);
  const racha = f.rachaKmh;
  const relevante = f.vientoKmh >= VIENTO_RELEVANTE.kmh || (racha ?? 0) >= VIENTO_RELEVANTE.rachaKmh;
  const viento = relevante
    ? { kmh: f.vientoKmh, rachaKmh: racha, flechaGrados: (f.vientoDirGrados + 180) % 360 }
    : null;
  const partes = [
    `${Math.round(f.temperaturaC)} grados`,
    seca === false ? `lluvia ${dichoLluvia}` : seca === true ? "seco" : "sin dato de lluvia",
    viento
      ? `viento del ${cardinalDe(f.vientoDirGrados)} ${Math.round(f.vientoKmh)} km/h${racha != null ? `, rachas de ${Math.round(racha)}` : ""}`
      : null,
  ].filter(Boolean);
  return {
    icono: iconoDe(f.codigoTiempo, f.deDia),
    temperatura: `${Math.round(f.temperaturaC)}°`,
    lluviaPct,
    lluviaMm,
    llueve: seca === false,
    seca: seca === true,
    viento,
    etiqueta: `${nombre}, ${f.horaLocal}:00: ${partes.join(", ")}`,
  };
}

/**
 * De las celdas de una fila (en orden de hora) a su resumen corto: «Seco» si
 * ninguna llueve; «Llueve» si llueven todas las que tienen dato; «Llueve 14–18»
 * si llueve en UN tramo seguido (de la hora en que empieza a la hora en que
 * acaba); «A ratos» si son varios tramos.
 */
export function resumenCorto(celdas: ReadonlyArray<CeldaComparada | null>, horas: readonly number[]): ResumenCorto {
  const conDato = celdas.filter((c): c is CeldaComparada => c != null && (c.seca || c.llueve));
  if (conDato.length === 0) return { tipo: "sin-dato", texto: "Sin dato" };
  if (!conDato.some((c) => c.llueve)) return { tipo: "seco", texto: "Seco" };
  if (conDato.every((c) => c.llueve)) return { tipo: "llueve", texto: "Llueve" };
  const tramos: { desde: number; hasta: number }[] = [];
  celdas.forEach((c, i) => {
    if (!c?.llueve) return;
    const ultimo = tramos.at(-1);
    if (ultimo && ultimo.hasta === i) ultimo.hasta = i + 1;
    else tramos.push({ desde: i, hasta: i + 1 });
  });
  if (tramos.length > 1) return { tipo: "a-ratos", texto: "A ratos" };
  const fin = tramos[0].hasta < horas.length ? horas[tramos[0].hasta] : horas[horas.length - 1] + 1;
  return { tipo: "llueve", texto: `Llueve ${horas[tramos[0].desde]}–${fin}` };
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
      const celdas = claves.map((clave) => {
        const f = porInstante.get(clave);
        return f ? celda(s.nombre, f, regla) : null;
      });
      return {
        nombre: s.nombre,
        resumen: textoDeLaLectura(ventanasSecas(s.franjas, ahoraIso, regla)),
        corto: resumenCorto(celdas, claves.map((clave) => horaDe.get(clave)!)),
        celdas,
      };
    }),
  };
}
