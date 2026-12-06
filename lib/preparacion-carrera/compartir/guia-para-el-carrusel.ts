/**
 * LO QUE EL CARRUSEL DE INSTAGRAM LEE DE LA GUÍA PUBLICADA
 * (`/preparar/<entrenador>/<carrera>/carrusel/<n>.png`, `carrusel.tsx`): el
 * `guia.html` que el entrenador aprobó y publicó en el bucket `guias` (la 56;
 * el mismo objeto que sirve `/preparar/guia/…`, `guia-publica.ts`). No hay
 * otra fuente pública de esos datos: el informe de la guía solo lo lee el
 * entrenador, y Nexo no tiene la clave de servicio. Así el carrusel dice
 * EXACTAMENTE lo que dice la guía, y si se publica otra versión, cambia con ella.
 *
 *   · el MAPA del recorrido con la línea coloreada por el viento de cada tramo:
 *     el SVG que pinta la guía (`mapa-de-la-carrera.tsx` de entrenos-online),
 *     recortado al recorrido y SIN sus textos. Los textos salen aparte
 *     (`textos`), porque el dibujo de las imágenes (resvg, en `next/og`) no
 *     tiene letra para el SVG de dentro: los pinta `carrusel.tsx` encima, con
 *     la de Nexo, en el mismo sitio;
 *   · los TRAMOS de «El ritmo por tramos» (km, viento, ritmo frente a la media);
 *   · los puestos de agua y la hora de salida de la portada, y el día en que se
 *     consultó la previsión;
 *   · las cifras de la PREVISIÓN de «El tiempo y la luz» (aire mín–máx, viento
 *     y si llueve), solo si la guía lleva previsión (no el clima típico).
 *
 * Lee marcas estables del HTML (`aria-label="Mapa del recorrido…"`,
 * `data-pieza`, los rótulos de la tabla). Si la guía cambia de forma y algo no
 * se encuentra, ese dato sale null o vacío y la diapositiva se pinta sin él:
 * nunca un dato inventado. Puro (sin red): la lectura, en `carrusel-datos.ts`.
 */

export type VientoDeLaGuia = "cara" | "favor" | "lado" | "flojo";

export interface TextoDelMapa {
  /** En unidades del lienzo de la guía (1000 de ancho), ya sin el recorte. */
  x: number;
  /** La línea base del texto. */
  y: number;
  letra: number;
  peso: number;
  color: string;
  /** Lleva el borde blanco de la guía (los nombres de barrio): se pinta con una sombra blanca. */
  halo: boolean;
  espaciado: number;
  texto: string;
  /** El texto de una etiqueta de tramo (el viento): se pinta en su píldora, con el color del viento en el borde. */
  pildora: { color: string } | null;
}

export interface MapaDelCarrusel {
  /** El SVG sin textos ni las cajas de las etiquetas de tramo, con el `viewBox` ya recortado. */
  svg: string;
  /** El recorte (unidades del lienzo de la guía). */
  caja: { x: number; y: number; ancho: number; alto: number };
  textos: TextoDelMapa[];
}

export interface TramoDeLaGuia {
  /** «0–2,4» (km), tal cual la tabla. */
  km: string;
  viento: VientoDeLaGuia;
  /** Los km/h que dice la tabla; null si flojo. */
  kmh: number | null;
  /** «+2 %», «−1 %», «±0 %»: el ritmo frente a la media. */
  ritmo: string;
}

/** Las cifras de la previsión, tal cual las escribe la guía; null las que no estén. */
export interface TiempoDeLaGuia {
  /** «5,7–14,1 °C». */
  aire: string | null;
  /** «8 km/h» (la media de las horas de carrera). */
  viento: string | null;
  /** true = la tabla hora a hora lleva lluvia; false = «Sin lluvia prevista»; null = la guía no lo dice. */
  lluvia: boolean | null;
  /** La previsión es de Open-Meteo (CC BY 4.0: se cita en la imagen). */
  openMeteo: boolean;
}

export interface GuiaParaElCarrusel {
  mapa: MapaDelCarrusel | null;
  tramos: TramoDeLaGuia[];
  puestosDeAgua: number | null;
  /** «09:00». */
  salida: string | null;
  /** «3 de diciembre»: el día en que se consultó la previsión del viento; null si la guía no lleva previsión. */
  consultada: string | null;
  /** Las cifras de la previsión; null si la guía no lleva previsión (o no se encuentra). */
  tiempo: TiempoDeLaGuia | null;
}

/* ── Texto plano ─────────────────────────────────────────────────────────── */

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function sinEntidades(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** El HTML como líneas de texto (sin estilos ni dibujos): una línea por cada trozo entre etiquetas. */
export function textoPlano(html: string): string {
  const s = html
    .replace(/<style[\s\S]*?<\/style>/gi, "\n")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "\n")
    .replace(/<[^>]+>/g, "\n");
  return sinEntidades(s)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/* ── Las cifras ──────────────────────────────────────────────────────────── */

const VIENTO_DE_LA_TABLA: Record<string, VientoDeLaGuia> = { cara: "cara", "a favor": "favor", lado: "lado", flojo: "flojo" };

/** Las filas de «El ritmo por tramos»: km · pendiente · viento · ritmo frente a la media. */
export function tramosDeLaGuia(plano: string): TramoDeLaGuia[] {
  const i = plano.indexOf("ritmo frente a tu media");
  if (i < 0) return [];
  const resto = plano.slice(i).split("\n").slice(1);
  const tramos: TramoDeLaGuia[] = [];
  for (let k = 0; k + 3 < resto.length; k += 4) {
    const [km, pendiente, viento, ritmo] = resto.slice(k, k + 4) as [string, string, string, string];
    if (!/^\d+(?:,\d+)?–\d+(?:,\d+)?$/.test(km) || !/%$/.test(pendiente)) break;
    const v = /^(cara|a favor|lado|flojo)(?: (\d+))?$/.exec(viento);
    if (!v || !/^[+−±-]\d+ %$/.test(ritmo)) break;
    tramos.push({ km, viento: VIENTO_DE_LA_TABLA[v[1]!]!, kmh: v[2] ? Number(v[2]) : null, ritmo });
  }
  return tramos;
}

/** Los puestos de agua de la portada («4» encima de «puestos de agua»). */
export function puestosDeAguaDe(plano: string): number | null {
  const m = /(?:^|\n)(\d{1,2})\npuestos de agua(?:\n|$)/.exec(plano);
  return m ? Number(m[1]) : null;
}

/** La hora de salida de la cabecera («Salida» y, debajo, «09:00»). */
export function salidaDe(plano: string): string | null {
  const m = /(?:^|\n)Salida\n(\d{2}:\d{2})(?:\n|$)/.exec(plano);
  return m ? m[1]! : null;
}

/** «3 de diciembre», de «(consultada el 3 de diciembre)»: solo si la guía lleva PREVISIÓN (no el tiempo típico). */
export function consultadaDe(plano: string): string | null {
  const m = /consultada el (\d{1,2} de [a-záéíóúñ]+)/i.exec(plano);
  return m ? m[1]! : null;
}

/**
 * Las cifras de «Previsión» (la línea «… (consultada el …)» y, debajo, pares
 * cifra/rótulo: «5,7–14,1 °C» «aire», «8 km/h» «viento»…) y la lluvia del pie
 * de la tabla hora a hora. Sin la línea de la consulta (clima típico, o sin
 * previsión), null.
 */
export function tiempoDe(plano: string): TiempoDeLaGuia | null {
  const lineas = plano.split("\n");
  const i = lineas.findIndex((l) => /^Previsión$/.test(l));
  if (i < 0 || !/consultada el /.test(lineas[i + 1] ?? "")) return null;
  const cifras: Record<string, string> = {};
  for (let k = i + 2; k + 1 < lineas.length && k < i + 16; k += 2) {
    const [valor, rotulo] = [lineas[k]!, lineas[k + 1]!];
    if (!/\d/.test(valor) && !/^[A-ZÁÉÍÓÚ][a-záéíóú]+$/.test(valor)) break;
    cifras[rotulo] = valor;
  }
  const aire = cifras.aire && /^-?\d+(?:,\d+)?–-?\d+(?:,\d+)? °C$/.test(cifras.aire) ? cifras.aire : null;
  const viento = cifras.viento && /^\d+(?:,\d+)? km\/h$/.test(cifras.viento) ? cifras.viento : null;
  // Con lluvia en alguna hora, la tabla lleva su columna y este pie; sin ella, «Sin lluvia prevista…».
  const lluvia = /La lluvia es la de la hora anterior\./.test(plano) ? true : /Sin lluvia prevista/.test(plano) ? false : null;
  if (!aire && !viento && lluvia === null) return null;
  return { aire, viento, lluvia, openMeteo: /Open-Meteo\.com/.test(plano) };
}

/* ── El mapa ─────────────────────────────────────────────────────────────── */

const atributo = (attrs: string, nombre: string): string | null => {
  const m = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(attrs);
  return m ? m[1]! : null;
};
const numero = (attrs: string, nombre: string, si: number = NaN): number => {
  const v = atributo(attrs, nombre);
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) ? n : si;
};

/** El SVG del mapa del recorrido (el primero: el de la hoja «El recorrido»), entero, o null. */
export function svgDelMapa(html: string): string | null {
  const m = /<svg[^>]*aria-label="Mapa del recorrido[^"]*"[^>]*>/.exec(html);
  if (!m) return null;
  const fin = html.indexOf("</svg>", m.index);
  if (fin < 0) return null;
  const svg = html.slice(m.index, fin + 6);
  // Un mapa no lleva otro <svg> dentro: si lo lleva, no es el que conocemos.
  return svg.indexOf("<svg", 1) < 0 ? svg : null;
}

/**
 * El mapa para el carrusel: sin textos (los devuelve aparte), sin las cajas de
 * las etiquetas de tramo (`carrusel.tsx` pinta su píldora), recortado al
 * recorrido con `margen` y con la forma `aspecto` (ancho / alto) del hueco.
 * `conEtiquetas` false: fuera también las etiquetas de tramo enteras (raya,
 * punto y píldora), para cuando el viento no marca y todas dirían «±0 %».
 */
export function mapaDelCarrusel(svgEntero: string, aspecto: number, margen = 30, conEtiquetas = true): MapaDelCarrusel | null {
  const vb = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svgEntero);
  if (!vb) return null;
  const [W, H] = [Number(vb[1]), Number(vb[2])];

  // Lo que manda en el recorte: la línea, los cortes y las etiquetas (no la base, que llena el lienzo).
  const xs: number[] = [];
  const ys: number[] = [];
  const punto = (x: number, y: number) => {
    if (Number.isFinite(x) && Number.isFinite(y)) {
      xs.push(x);
      ys.push(y);
    }
  };
  for (const m of svgEntero.matchAll(/<path data-pieza="tramo" d="([^"]+)"/g)) {
    for (const p of m[1]!.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) punto(Number(p[1]), Number(p[2]));
  }
  if (xs.length === 0) return null;

  const textos: TextoDelMapa[] = [];
  // Las etiquetas de tramo: su píldora (la caja y el texto salen del SVG; la raya y el punto se quedan).
  let svg = svgEntero.replace(/<g data-pieza="tramo-etiqueta">([\s\S]*?)<\/g>/g, (todo, dentro: string) => {
    if (!conEtiquetas) return "";
    const rect = /<rect([^>]*)>(?:<\/rect>)?/.exec(dentro);
    const texto = /<text([^>]*)>([\s\S]*?)<\/text>/.exec(dentro);
    if (!rect || !texto) return todo;
    const r = rect[1]!;
    const [rx, ry, rw, rh] = [numero(r, "x"), numero(r, "y"), numero(r, "width"), numero(r, "height")];
    const color = atributo(r, "stroke") ?? "#121a26";
    const contenido = sinEntidades(texto[2]!.replace(/<[^>]+>/g, "")).trim();
    if (!contenido || ![rx, ry, rw, rh].every(Number.isFinite)) return todo;
    punto(rx, ry);
    punto(rx + rw, ry + rh);
    textos.push({ x: rx + rw / 2, y: ry + rh / 2, letra: numero(texto[1]!, "font-size", 34), peso: 800, color, halo: false, espaciado: 0, texto: contenido, pildora: { color } });
    return dentro.replace(rect[0], "").replace(texto[0], "");
  });
  // El resto de textos (barrios, hitos, SALIDA y META): fuera del SVG, a la lista.
  svg = svg.replace(/<text([^>]*)>([\s\S]*?)<\/text>/g, (_, a: string, dentro: string) => {
    const conColor = /<tspan[^>]*fill="([^"]+)"/.exec(dentro);
    const texto = sinEntidades(dentro.replace(/<[^>]+>/g, "")).trim();
    if (texto) {
      textos.push({
        x: numero(a, "x"),
        y: numero(a, "y"),
        letra: numero(a, "font-size", 20),
        peso: numero(a, "font-weight", 600),
        color: conColor?.[1] ?? atributo(a, "fill") ?? "#121a26",
        halo: (atributo(a, "stroke") ?? "").toLowerCase() === "#fff",
        espaciado: numero(a, "letter-spacing", 0),
        texto,
        pildora: null,
      });
    }
    return "";
  });
  for (const m of svgEntero.matchAll(/<g data-pieza="(?:corte)">[\s\S]*?<\/g>/g)) {
    for (const l of m[0].matchAll(/x1="(-?[\d.]+)" y1="(-?[\d.]+)"/g)) punto(Number(l[1]), Number(l[2]));
  }
  // SALIDA y META (sus cajas) también caben.
  for (const t of textos) if (!t.pildora && !t.halo) punto(t.x, t.y);

  // El recorte: lo que manda + el margen, a la forma del hueco y dentro del lienzo.
  let x0 = Math.min(...xs) - margen;
  let x1 = Math.max(...xs) + margen;
  let y0 = Math.min(...ys) - margen;
  let y1 = Math.max(...ys) + margen;
  let ancho = x1 - x0;
  let alto = y1 - y0;
  if (ancho / alto < aspecto) {
    const nuevo = alto * aspecto;
    x0 -= (nuevo - ancho) / 2;
    ancho = nuevo;
  } else {
    const nuevo = ancho / aspecto;
    y0 -= (nuevo - alto) / 2;
    alto = nuevo;
  }
  // Más grande que el lienzo: el lienzo entero a esa forma (queda franja; no pasa con un mapa de la guía).
  if (ancho > W) {
    ancho = W;
    alto = W / aspecto;
  }
  if (alto > H) {
    alto = H;
    ancho = H * aspecto;
  }
  x0 = Math.min(Math.max(0, x0), W - ancho);
  y0 = Math.min(Math.max(0, y0), H - alto);
  x1 = x0 + ancho;
  y1 = y0 + alto;
  const r = (v: number) => Math.round(v * 10) / 10;
  const caja = { x: r(x0), y: r(y0), ancho: r(x1 - x0), alto: r(y1 - y0) };

  // La etiqueta <svg>: el viewBox recortado, con xmlns (lo pide resvg en un `data:`) y sin estilos de página.
  svg = svg.replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caja.x} ${caja.y} ${caja.ancho} ${caja.alto}">`);
  return { svg, caja, textos };
}

/** Todo lo que el carrusel lee de la guía publicada. `aspecto`, la forma del hueco del mapa (ancho / alto). */
export function guiaParaElCarrusel(html: string, aspecto: number): GuiaParaElCarrusel {
  const plano = textoPlano(html);
  const svg = svgDelMapa(html);
  const tramos = tramosDeLaGuia(plano);
  let mapa: MapaDelCarrusel | null = null;
  try {
    // Ritmo parejo (sin viento que marque y todo «±0 %»): el mapa sin etiquetas de tramo.
    mapa = svg ? mapaDelCarrusel(svg, aspecto, 30, ritmoDeLaGuia(tramos) !== "parejo") : null;
  } catch {
    mapa = null;
  }
  return { mapa, tramos, puestosDeAgua: puestosDeAguaDe(plano), salida: salidaDe(plano), consultada: consultadaDe(plano), tiempo: tiempoDe(plano) };
}

/**
 * Cómo sale el ritmo de la guía, para los textos y el mapa:
 *   · «viento»: algún tramo con viento que marca (de cara, a favor, de lado);
 *   · «desnivel»: todo flojo, pero el ritmo cambia de un tramo a otro (las cuestas);
 *   · «parejo»: todo flojo y todo «±0 %» (un tramo, o varios iguales);
 *   · null: la guía no trae la tabla de tramos (no se dice nada).
 */
export type RitmoDeLaGuia = "viento" | "desnivel" | "parejo";
export function ritmoDeLaGuia(tramos: TramoDeLaGuia[]): RitmoDeLaGuia | null {
  if (tramos.length === 0) return null;
  if (tramos.some((t) => t.viento !== "flojo")) return "viento";
  return tramos.every((t) => t.ritmo === "±0 %") ? "parejo" : "desnivel";
}

/* ── Dónde cabe un cartel dentro del mapa ────────────────────────────────── */

export type Esquina = "arriba-izquierda" | "arriba-derecha" | "abajo-izquierda" | "abajo-derecha";

/** El rectángulo de un cartel de `tamano` (fracción del hueco, 0–1) en esa esquina, en fracciones. */
function rectanguloDe(esquina: Esquina, tamano: { ancho: number; alto: number }) {
  const x0 = esquina.endsWith("izquierda") ? 0 : 1 - tamano.ancho;
  const y0 = esquina.startsWith("arriba") ? 0 : 1 - tamano.alto;
  return { x0, y0, x1: x0 + tamano.ancho, y1: y0 + tamano.alto };
}

/** La caja aproximada de un texto del mapa, en fracciones del recorte (centrado en x, `y` su línea base). */
function cajaDelTexto(mapa: MapaDelCarrusel, t: TextoDelMapa) {
  const medio = (t.letra * (0.62 * t.texto.length + 0.4)) / 2;
  const { x, y, ancho, alto } = mapa.caja;
  return { x0: (t.x - medio - x) / ancho, x1: (t.x + medio - x) / ancho, y0: (t.y - t.letra - y) / alto, y1: (t.y + t.letra * 0.3 - y) / alto };
}

const seTocan = (a: { x0: number; y0: number; x1: number; y1: number }, b: { x0: number; y0: number; x1: number; y1: number }) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * La esquina del mapa recortado donde un cartel de `tamano` (en fracción del
 * hueco: 0–1 de ancho y de alto) no pisa la línea del recorrido (sus tramos,
 * muestreados) ni sus marcas (hitos de km, META, SALIDA, píldoras). Los nombres
 * de barrio no cuentan: el que quede debajo se quita (`sinTextosBajoElCartel`).
 * La primera libre en orden de lectura; si ninguna lo está, la que menos pisa.
 * Así la línea «Poco viento…» no tapa el recorrido aunque cambie el recorte.
 */
export function esquinaLibre(mapa: MapaDelCarrusel, tamano: { ancho: number; alto: number }): Esquina {
  const { x: cx, y: cy, ancho, alto } = mapa.caja;
  const puntos: Array<[number, number]> = [];
  for (const m of mapa.svg.matchAll(/<path data-pieza="tramo" d="([^"]+)"/g)) {
    let previo: [number, number] | null = null;
    for (const p of m[1]!.matchAll(/([ML])(-?[\d.]+) (-?[\d.]+)/g)) {
      const actual: [number, number] = [Number(p[2]), Number(p[3])];
      if (p[1] === "L" && previo) {
        const pasos = Math.max(1, Math.ceil(Math.hypot(actual[0] - previo[0], actual[1] - previo[1]) / 4));
        for (let k = 1; k <= pasos; k++) puntos.push([previo[0] + ((actual[0] - previo[0]) * k) / pasos, previo[1] + ((actual[1] - previo[1]) * k) / pasos]);
      } else puntos.push(actual);
      previo = actual;
    }
  }
  const fracciones = puntos.map(([x, y]) => ({ x0: (x - cx) / ancho, x1: (x - cx) / ancho, y0: (y - cy) / alto, y1: (y - cy) / alto }));
  const marcas = mapa.textos.filter((t) => !t.halo).map((t) => cajaDelTexto(mapa, t));
  let mejor: Esquina = "arriba-izquierda";
  let menos = Infinity;
  for (const esquina of ["arriba-izquierda", "arriba-derecha", "abajo-izquierda", "abajo-derecha"] as const) {
    const r = rectanguloDe(esquina, tamano);
    const pisa = [...fracciones, ...marcas].filter((c) => seTocan(c, { ...r, x1: r.x1 + 1e-9, y1: r.y1 + 1e-9 })).length;
    if (pisa === 0) return esquina;
    if (pisa < menos) [mejor, menos] = [esquina, pisa];
  }
  return mejor;
}

/** El mapa sin los nombres de barrio que quedarían debajo del cartel (a medias se leerían mal). */
export function sinTextosBajoElCartel(mapa: MapaDelCarrusel, esquina: Esquina, tamano: { ancho: number; alto: number }): MapaDelCarrusel {
  const r = rectanguloDe(esquina, tamano);
  return { ...mapa, textos: mapa.textos.filter((t) => !t.halo || !seTocan(cajaDelTexto(mapa, t), r)) };
}
