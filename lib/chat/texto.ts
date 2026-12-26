/**
 * El TEXTO de un mensaje del chat, en trozos seguros de pintar.
 *
 * Un mensaje se pinta SIEMPRE como texto: nunca se interpreta como HTML. Lo
 * único que deja de ser texto llano son los enlaces, y aquí se decide cuáles:
 * solo `http://`, `https://` y `www.` (que se abre por https). Nada de
 * `javascript:`, `data:`, `mailto:` ni esquemas raros: lo que no pasa por
 * `new URL()` con protocolo http(s) se queda como texto.
 *
 * Puro: sin DOM, sin red. Lo pinta `components/chat/texto-del-mensaje.tsx`.
 */

export type Trozo = { tipo: "texto"; texto: string } | { tipo: "enlace"; texto: string; href: string };

/** Candidatos a enlace: un esquema http(s) o un `www.` al principio de palabra. */
const CANDIDATO = /(?:https?:\/\/|www\.)[^\s<>"'«»]+/gi;

/** Lo que cierra una frase y no una dirección: «mira https://nexo.app.» */
const COLA = /[.,;:!?…]+$/;

function recortarCola(url: string): string {
  let u = url;
  for (;;) {
    const antes = u;
    u = u.replace(COLA, "");
    // Un paréntesis de cierre solo es de la dirección si dentro hay uno abierto.
    if (u.endsWith(")") && !u.includes("(")) u = u.slice(0, -1);
    if (u.endsWith("]") && !u.includes("[")) u = u.slice(0, -1);
    if (u === antes) return u;
  }
}

function hrefSeguro(visible: string): string | null {
  const conEsquema = /^https?:\/\//i.test(visible) ? visible : `https://${visible}`;
  try {
    const url = new URL(conEsquema);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    // Un dominio de verdad: con punto, sin usuario ni contraseña delante.
    if (!url.hostname.includes(".") || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Parte el texto en trozos de texto y de enlace, en orden. */
export function trocear(texto: string): Trozo[] {
  const trozos: Trozo[] = [];
  let desde = 0;
  const empujarTexto = (t: string) => {
    if (!t) return;
    const ultimo = trozos.at(-1);
    if (ultimo?.tipo === "texto") ultimo.texto += t;
    else trozos.push({ tipo: "texto", texto: t });
  };

  for (const m of texto.matchAll(CANDIDATO)) {
    const inicio = m.index ?? 0;
    // «www.» pegado a otra palabra («awww.») no es una dirección.
    if (inicio > 0 && /[\p{L}\p{N}@]/u.test(texto[inicio - 1] ?? "") && !/^https?:/i.test(m[0])) continue;
    const visible = recortarCola(m[0]);
    const href = visible ? hrefSeguro(visible) : null;
    if (!href) continue;
    empujarTexto(texto.slice(desde, inicio));
    trozos.push({ tipo: "enlace", texto: visible, href });
    desde = inicio + visible.length;
  }
  empujarTexto(texto.slice(desde));
  return trozos;
}

const PICTOGRAMA = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const SOLO_EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200d|\ufe0f|\u20e3|[\u{e0020}-\u{e007f}]|\s)+$/u;

/**
 * Cuántos emojis lleva un mensaje que es SOLO emojis (1, 2 o 3), o 0 si lleva
 * texto o más de tres. Con 1-3 la burbuja desaparece y el emoji va grande,
 * como en Mensajes del iPhone.
 */
export function soloEmojis(texto: string): 0 | 1 | 2 | 3 {
  const t = texto.trim();
  if (!t || t.length > 40 || !SOLO_EMOJI.test(t) || !PICTOGRAMA.test(t)) return 0;
  let cuantos = 0;
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const partes = new Intl.Segmenter("es", { granularity: "grapheme" }).segment(t);
    for (const p of partes) if (p.segment.trim()) cuantos += 1;
  } else {
    cuantos = [...t.replace(/\s/g, "")].filter((c) => PICTOGRAMA.test(c)).length;
  }
  return cuantos >= 1 && cuantos <= 3 ? (cuantos as 1 | 2 | 3) : 0;
}

/** Una línea para la lista de conversaciones: sin saltos, sin espacios dobles. */
export function enUnaLinea(texto: string, max = 140): string {
  const t = texto.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
