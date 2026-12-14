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
 * Lo que sale en MINUTOS (una serie «4x8'» o una salida «de 2 h») no se pasa a
 * metros aquí: hace falta el ritmo del atleta, y eso lo hace la acción de
 * servidor con sus zonas (`app/(app)/donde-entrenar/acciones-busqueda.ts`). En
 * bici no se pasa nunca: sus zonas van en vatios y la potencia no da velocidad
 * sin pendiente, viento y posición.
 *
 * Una subida suelta («puerto de 6 km», «subida de 800 m al 6%») es una serie de
 * UNA repetición en cuesta, y su distancia no es la de la ruta. Un puerto con
 * NOMBRE («subir la Morcuera») o sin medida («80 km con puerto») es otra cosa:
 * una salida en bici a un puerto (ver `puertoDe`).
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
    /**
     * Las reglas ponen Z4 si la frase no dice zona (`ZONA_POR_DEFECTO`); el
     * respaldo con IA deja `null` (mejoras IA 14-dic-2026: no rellenar lo que
     * la frase no dice).
     */
    zona: string | null;
    /** Igual: las reglas suponen llano; la IA deja `null` = cualquier terreno. */
    pendiente: Pendiente | null;
  } | null;
  /** La distancia total de la ruta, si la frase la dice («12 km»). */
  distanciaTotalM: number | null;
  /**
   * La duración de toda la salida, si la frase la dice y NO dice la distancia
   * («salida de 2 h», «1 h en Z2»). `zona` solo si la frase la dice.
   */
  duracionTotal: { segundos: number; zona: string | null } | null;
  /**
   * Salida en bici a un PUERTO: «80 km en bici con puerto» (`nombre: null`, los
   * que cuadren con la distancia) o «subir la Morcuera» (`nombre: "Morcuera"`).
   * `null` = no se ha pedido puerto. Solo en bici (ver `puertoDe`).
   */
  puerto: { nombre: string | null } | null;
};

const num = (s: string) => Number.parseFloat(s.replace(",", "."));

/** Sin zona dicha, una serie se supone de umbral: es lo que suele pedir tramo. */
const ZONA_POR_DEFECTO = "Z4";

const RE_BICI = /\b(bici|bicis|bicicleta|ciclismo|btt|mtb|gravel|carretera)\b/i;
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

/** «12 km». No «30 km/h», que es una velocidad. */
const RE_TOTAL = /(\d+(?:[.,]\d+)?)\s*(km|k|kms|kilómetros|kilometros)\b(?!\s*\/\s*h)/gi;

/** «puerto de 6 km», «subida de 800 m», «6 cuestas de 400 m». */
const RE_SUBIDA_SUELTA =
  /(?:\b(\d{1,2})\s+)?\b(?:puertos?|subidas?|cuestas?|repechos?|rampas?)\s+(?:de\s+)?(\d+(?:[.,]\d+)?)\s*(km|kms|k|kilómetros|kilometros|metros|mts|m)\b/i;

/** «2 h», «2h30», «1,5 horas», «2 horas y media». */
const RE_HORAS =
  /(\d+(?:[.,]\d+)?)\s*(?:horas?|h)(?:\s*(?:y\s*)?(media|\d{1,2})\s*(?:minutos|min|')?)?(?![a-zñáéíóú])/i;
/** «90 min», «75'». Solo cuenta fuera de la serie. */
const RE_MINUTOS = /(\d{2,3})\s*(?:minutos|mins|min|'|’|′)(?![a-zñáéíóú])/i;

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
    zona: zonaDicha(texto) ?? ZONA_POR_DEFECTO,
    pendiente: pendienteDe(texto),
  };
}

function zonaDicha(texto: string): string | null {
  const z = RE_ZONA.exec(texto);
  return z ? `Z${z[1]}` : null;
}

/** «puerto de 6 km» (una) o «6 cuestas de 400 m» (seis): series en cuesta sin «x». */
function subidas(texto: string): Busqueda["serie"] {
  const m = RE_SUBIDA_SUELTA.exec(texto);
  if (!m) return null;
  const repeticiones = m[1] ? Number(m[1]) : 1;
  const valor = num(m[2]);
  const unidad = m[3].toLowerCase();
  const metros = Math.round(["m", "mts", "metros"].includes(unidad) ? valor : valor * 1000);
  if (!(metros >= 100) || !(repeticiones >= 1 && repeticiones <= 50)) return null;
  const pendiente = pendienteDe(texto);
  return {
    repeticiones,
    metros,
    segundos: null,
    zona: zonaDicha(texto) ?? ZONA_POR_DEFECTO,
    // Es una subida aunque el % dicho sea bajo: no se busca llano.
    pendiente: pendiente.min < 0 ? CUESTA : pendiente,
  };
}

function duracionDe(texto: string): number | null {
  const h = RE_HORAS.exec(texto);
  if (h) {
    const extra = h[2] == null ? 0 : h[2].toLowerCase() === "media" ? 30 : Number(h[2]);
    const s = Math.round(num(h[1]) * 3600) + extra * 60;
    return s > 0 ? s : null;
  }
  const m = RE_MINUTOS.exec(texto);
  return m ? Number(m[1]) * 60 : null;
}

/**
 * PUERTOS. «puerto» significa dos cosas y se distinguen por lo que le sigue:
 *
 *  · con una MEDIDA detrás («puerto de 6 km») es una subida suelta, o sea una
 *    serie de una repetición en cuesta para buscar TRAMOS (`RE_SUBIDA_SUELTA`).
 *    Así era antes de que hubiera puertos y así sigue: quien da los km de la
 *    subida busca dónde hacerla cerca, no una salida a la sierra.
 *  · con un NOMBRE detrás («puerto de Navacerrada», «subir la Morcuera», «alto
 *    del León») o sin nada («80 km con puerto») es una salida en bici a un
 *    puerto de verdad, que traza `lib/rutas/puertos.ts`.
 *
 * Lo primero se mira antes: si la frase ya es una subida suelta, no es puerto.
 */
const RE_PUERTO_GENERICO = /\bpuertos?\b/i;

/** «puerto de (la) X», «alto del X», «collado de X»: lo que va detrás es el nombre. */
const RE_PUERTO_CON_NOMBRE =
  /\b(?:puerto|alto|collado)\s+(?:(?:de|del)\s+)?(?:(?:la|el|los|las)\s+)?([^\s,.;]+(?:\s+[^\s,.;]+){0,2})/i;

/** «subir (a) (la) X», «subir el puerto de X»: lo que se sube. */
const RE_SUBIR =
  /\bsubir\s+(?:(?:a|al)\s+)?(?:(?:el|la|los|las)\s+)?(?:(?:puerto|alto|collado)\s+(?:(?:de|del)\s+)?(?:(?:la|el|los|las)\s+)?)?([^\s,.;]+(?:\s+[^\s,.;]+){0,2})/i;

/** Lo que puede ir detrás de «subir» o «puerto de» y NO es el nombre de un puerto. */
const NO_ES_NOMBRE = new Set([
  "cuesta", "cuestas", "subida", "subidas", "repecho", "repechos", "rampa", "rampas",
  "puerto", "puertos", "montaña", "montana", "monte", "sierra", "en", "con", "por", "y",
  "desde", "de", "del", "a", "al", "hoy", "mañana", "bici", "bicicleta", "carretera",
  "un", "una", "algo", "lo", "que", "para", "ritmo", "nivel", "pulso",
]);

/** Corta el nombre en la primera palabra que ya no es nombre («Navacerrada en bici» → «Navacerrada»). */
function soloElNombre(bruto: string): string | null {
  const palabras: string[] = [];
  for (const p of bruto.split(/\s+/)) {
    if (/\d/.test(p) || NO_ES_NOMBRE.has(p.toLowerCase())) break;
    palabras.push(p);
  }
  const nombre = palabras.join(" ");
  return nombre.length >= 3 ? nombre : null;
}

function puertoDe(texto: string): Busqueda["puerto"] {
  for (const re of [RE_SUBIR, RE_PUERTO_CON_NOMBRE]) {
    const m = re.exec(texto);
    const nombre = m ? soloElNombre(m[1]) : null;
    if (nombre) return { nombre };
  }
  return RE_PUERTO_GENERICO.test(texto) ? { nombre: null } : null;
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

  const dicho = RE_BICI.test(limpio) ? "bici" : RE_CARRERA.test(limpio) ? "carrera" : null;

  const enSerie = serieDe(limpio);
  if (enSerie === "ilegible") return null;
  const serie = enSerie ?? subidas(limpio);

  // Un puerto con medida («puerto de 6 km») ya es la serie de arriba, y con
  // cualquier otra serie la frase busca tramos («6x1000 para subir el ritmo»
  // no es un puerto llamado «ritmo»). Si no hay serie y la frase no dice
  // carrera, es una salida en bici a un puerto. A pie no hay puertos: el tope
  // de 60 km y el perfil de andar no están para eso.
  const puerto = dicho === "carrera" || serie ? null : puertoDe(limpio);
  const deporte = puerto ? "bici" : dicho;

  // La distancia total es la que NO forma parte de la serie: en «5x2km, 14 km»
  // el 2 km es la serie y el 14 la ruta; en «puerto de 6 km», el 6 es la subida.
  const sinSerie = enSerie
    ? limpio.replace(RE_SERIE, " ")
    : serie
      ? limpio.replace(RE_SUBIDA_SUELTA, " ")
      : limpio;
  const totales = [...sinSerie.matchAll(RE_TOTAL)].map((m) => Math.round(num(m[1]) * 1000));
  const distanciaTotalM = totales.length > 0 ? Math.max(...totales) : null;

  // La duración solo cuenta si no hay distancia: en «60 km, unas 2 h» la ruta
  // son 60 km y las 2 h, un comentario.
  const segundos = distanciaTotalM === null ? duracionDe(sinSerie) : null;
  const duracionTotal = segundos != null ? { segundos, zona: serie ? null : zonaDicha(limpio) } : null;

  if (!serie && distanciaTotalM === null && duracionTotal === null && !puerto?.nombre) {
    // «en llano», «cuestas», «con puerto» a secas: hay intención pero no
    // medida. Que lo diga la IA o, si tampoco, la pantalla. Un puerto CON
    // nombre sí basta: la distancia la pone dónde está.
    return null;
  }

  return { deporte, serie, distanciaTotalM, duracionTotal, puerto };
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
    if (s.repeticiones === 1 && s.metros != null && s.pendiente && s.pendiente.min >= 0) {
      // Una subida suelta: «subida de 6 km · del 3 al 12%».
      partes.push(`subida de ${cuanto} · del ${s.pendiente.min} al ${s.pendiente.max}%`);
    } else {
      const terreno =
        s.pendiente == null
          ? null
          : s.pendiente.min < 0
            ? "llano"
            : `cuesta del ${s.pendiente.min} al ${s.pendiente.max}%`;
      partes.push(`${s.repeticiones}×${cuanto}${s.zona ? ` en ${s.zona}` : ""}${terreno ? ` · ${terreno}` : ""}`);
    }
  }
  if (b.puerto) {
    partes.push(b.puerto.nombre ? `subir ${b.puerto.nombre}` : "con puerto");
  }
  if (b.distanciaTotalM != null) {
    partes.push(`ruta de ${(b.distanciaTotalM / 1000).toString().replace(".", ",")} km`);
  } else if (b.duracionTotal != null) {
    const zona = b.duracionTotal.zona ? ` en ${b.duracionTotal.zona}` : "";
    partes.push(`salida de ${duracionEnTexto(b.duracionTotal.segundos)}${zona}`);
  }
  return partes.join(" · ");
}

function duracionEnTexto(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const min = Math.round((segundos % 3600) / 60);
  if (h === 0) return `${min} min`;
  return min === 0 ? `${h} h` : `${h} h ${min} min`;
}
