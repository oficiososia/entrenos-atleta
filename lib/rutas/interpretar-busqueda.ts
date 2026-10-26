/**
 * El buscador libre de «Dónde entrenar»: de una frase («6x1000 en llano»,
 * «8x3' en cuesta», «rodaje de 12 km», «10x400 al 4-6%») a lo que hay que
 * buscar — los tramos de la serie y/o la distancia de la ruta.
 *
 * Reglas sin IA, puras. Cuando no entienden la frase devuelven `null` y quien
 * llama prueba con Claude (`interpretar-con-ia.ts`, decisión del dueño del
 * 26-oct-2026: reglas primero, Claude de respaldo). Lo que ninguno de los dos
 * entiende se dice, no se adivina.
 *
 * Lo que sale en MINUTOS no se pasa a metros aquí: hace falta el ritmo del
 * atleta, y eso lo hace la acción de servidor con sus zonas
 * (`app/(app)/donde-entrenar/acciones-busqueda.ts`).
 *
 * Lo usan esa acción y sus tests.
 */

export type Pendiente = { min: number; max: number };

export const LLANO: Pendiente = { min: -2, max: 2 };
export const CUESTA: Pendiente = { min: 3, max: 12 };

export type Busqueda = {
  /** Lo que el atleta va a hacer fuera: carrera o bici. `null` = no lo ha dicho. */
  deporte: "carrera" | "bici" | null;
  /** La serie, si la frase tiene una («6x1000»). */
  serie: {
    repeticiones: number;
    /** Exactamente uno de los dos: metros o segundos. */
    metros: number | null;
    segundos: number | null;
    zona: string;
    pendiente: Pendiente;
  } | null;
  /** La distancia total de la ruta, si la frase la dice («12 km»). */
  distanciaTotalM: number | null;
};

const num = (s: string) => Number.parseFloat(s.replace(",", "."));

/** Sin zona dicha, una serie se supone de umbral: es lo que suele pedir tramo. */
const ZONA_POR_DEFECTO = "Z4";

const RE_BICI = /\b(bici|ciclismo|rodillo|mtb|gravel|carretera)\b/i;
const RE_CARRERA = /\b(correr|carrera|corriendo|rodaje|trote|tirada|series|fartlek)\b/i;
const RE_CUESTA = /\b(cuesta|cuestas|subida|subidas|repecho|repechos|rampa|rampas|puerto)\b/i;
const RE_PCT = /(\d+(?:[.,]\d+)?)\s*(?:[-–]|a|y)\s*(\d+(?:[.,]\d+)?)\s*%/i;
const RE_PCT_UNO = /(?:al?\s*)?(\d+(?:[.,]\d+)?)\s*%/i;
const RE_ZONA = /\bz\s?([1-8])\b/i;

/**
 * «6x1000», «6 x 1000 m», «5x2km», «8x3'», «8x3 min», «4x5'30"», «10×400».
 * Sin unidad: hasta 20 son kilómetros («5x2»), a partir de 50 son metros.
 */
const RE_SERIE =
  /(\d{1,2})\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(minutos|mins|min|kms|km|k|metros|mts|m|'|’|′)?\s*(?:(\d{1,2})\s*(?:"|”|″|s|seg))?/i;

const RE_TOTAL = /(\d+(?:[.,]\d+)?)\s*(km|k|kms|kilómetros|kilometros)\b/gi;

function serieDe(texto: string): Busqueda["serie"] | "ilegible" | null {
  const m = RE_SERIE.exec(texto);
  if (!m) return null;

  const repeticiones = Number(m[1]);
  const valor = num(m[2]);
  const unidad = (m[3] ?? "").toLowerCase();
  const seg = m[4] ? Number(m[4]) : 0;
  if (!(repeticiones >= 1 && repeticiones <= 50) || !(valor > 0)) return "ilegible";

  let metros: number | null = null;
  let segundos: number | null = null;
  if (["min", "mins", "minutos", "'", "’", "′"].includes(unidad)) {
    segundos = Math.round(valor * 60) + seg;
  } else if (["km", "k", "kms"].includes(unidad)) {
    metros = Math.round(valor * 1000);
  } else if (["m", "mts", "metros"].includes(unidad)) {
    metros = Math.round(valor);
  } else if (valor <= 20) {
    metros = Math.round(valor * 1000);
  } else if (valor >= 50) {
    metros = Math.round(valor);
  } else {
    return "ilegible";
  }

  return {
    repeticiones,
    metros,
    segundos,
    zona: RE_ZONA.exec(texto) ? `Z${RE_ZONA.exec(texto)![1]}` : ZONA_POR_DEFECTO,
    pendiente: pendienteDe(texto),
  };
}

function pendienteDe(texto: string): Pendiente {
  const rango = RE_PCT.exec(texto);
  if (rango) {
    const a = num(rango[1]);
    const b = num(rango[2]);
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }
  const uno = RE_PCT_UNO.exec(texto);
  if (uno) {
    const p = num(uno[1]);
    // «al 6%»: medio punto arriba y abajo, que ningún tramo real es exacto.
    return p <= 2 ? LLANO : { min: Math.max(p - 1, 0), max: p + 1 };
  }
  if (RE_CUESTA.test(texto)) return CUESTA;
  return LLANO;
}

export function interpretarBusqueda(texto: string): Busqueda | null {
  const limpio = texto.trim();
  if (limpio.length === 0) return null;

  const deporte = RE_BICI.test(limpio) ? "bici" : RE_CARRERA.test(limpio) ? "carrera" : null;

  const serie = serieDe(limpio);
  if (serie === "ilegible") return null;

  // La distancia total es la que NO forma parte de la serie: en «5x2km, 14 km»
  // el 2 km es la serie y el 14 la ruta.
  const sinSerie = serie ? limpio.replace(RE_SERIE, " ") : limpio;
  const totales = [...sinSerie.matchAll(RE_TOTAL)].map((m) => Math.round(num(m[1]) * 1000));
  const distanciaTotalM = totales.length > 0 ? Math.max(...totales) : null;

  if (!serie && distanciaTotalM === null) {
    // «en llano», «cuestas»: hay intención pero no medida. Que lo diga Claude
    // o, si tampoco, la pantalla.
    return null;
  }

  return { deporte, serie, distanciaTotalM };
}

/** «6×1000 m en Z4 · llano», para que el atleta vea lo que se ha entendido. */
export function describirBusqueda(b: Busqueda): string {
  const partes: string[] = [];
  if (b.serie) {
    const s = b.serie;
    const cuanto =
      s.metros != null
        ? s.metros >= 1000 && s.metros % 100 === 0
          ? `${(s.metros / 1000).toString().replace(".", ",")} km`
          : `${s.metros} m`
        : s.segundos! % 60 === 0
          ? `${s.segundos! / 60}'`
          : `${Math.floor(s.segundos! / 60)}'${String(s.segundos! % 60).padStart(2, "0")}"`;
    const terreno = s.pendiente.min < 0 ? "llano" : `cuesta del ${s.pendiente.min} al ${s.pendiente.max}%`;
    partes.push(`${s.repeticiones}×${cuanto} en ${s.zona} · ${terreno}`);
  }
  if (b.distanciaTotalM != null) {
    partes.push(`ruta de ${(b.distanciaTotalM / 1000).toString().replace(".", ",")} km`);
  }
  return partes.join(" · ");
}
