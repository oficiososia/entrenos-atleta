/**
 * EL VALIDADOR de las respuestas del chat «Pregúntale a tu carrera» (DISENO-
 * chatbot-y-entorno.md §2, «Las cifras»). Una respuesta solo sale si:
 *
 *   1. llamó al menos a UNA herramienta en ese turno (lo que no sale de los
 *      datos no se dice: sin herramienta no hay de dónde citar);
 *   2. CADA número que escribe sale de lo que devolvieron las herramientas
 *      de ESE turno (`paraElModelo`, `chat-herramientas.ts`). «1,2 km», «08:15»
 *      y «21 de febrero» valen si las herramientas dijeron 1,2, 8, 15 y 21; el
 *      «500 ml» que se inventa, no;
 *   3. no escribe números en letras («noventa gramos», «a las nueve», «diecisiete
 *      vasos», «½ litro»): un número en letras no se puede contrastar. Salvo
 *      «un/una» (artículos: «una vuelta», «un gel» si el gel sale de los
 *      datos) y las palabras que salen TAL CUAL de los datos (un nombre: «Hotel
 *      Mil Palmeras»). «Un», «medio», «un par de» o «un cuarto de» delante de
 *      una unidad de medida («un litro», «media hora») tampoco;
 *   4. no dice nada de la lista de frases prohibidas del informe
 *      (`frases-prohibidas.ts`: ni L/h ni mg/h, ni suplementos, ni medicación,
 *      ni diagnósticos…).
 *
 * Si algo falla, la respuesta ENTERA se cambia por `NO_LO_TENGO`. Prefiere
 * callar de más: «eso no lo tengo» siempre es verdad.
 *
 * Puro. Lo llama `chat-ia.ts`.
 */

import { NO_LO_TENGO } from "./chat-modelo";
import { buscarFrasesProhibidas, type ContextoDelValidador } from "./frases-prohibidas";

export type MotivoDeRechazo = "sin_herramientas" | "cifra_sin_fuente" | "numero_en_letras" | "frase_prohibida" | "vacia";

export type VeredictoDelValidador = { ok: true } | { ok: false; motivo: MotivoDeRechazo; fragmento: string };

/** Todos los números de un texto: «1,2» y «1.2» → 1.2; «3.800» → también 3800; «08» → 8. */
export function numerosDe(texto: string): Set<string> {
  const fuera = new Set<string>();
  for (const m of texto.matchAll(/\d+(?:[.,]\d+)*/g)) for (const n of lecturas(m[0])) fuera.add(n);
  return fuera;
}

/** Las formas en que se puede leer un número escrito («1.250» = 1250 o 1,25). */
function lecturas(token: string): string[] {
  const fuera = new Set<string>();
  const add = (s: string) => {
    const n = Number(s);
    if (Number.isFinite(n)) fuera.add(String(n));
  };
  const partes = token.split(/[.,]/);
  if (partes.length === 1) add(token);
  else if (partes.length === 2) {
    add(`${partes[0]}.${partes[1]}`);
    if (partes[1]!.length === 3) add(`${partes[0]}${partes[1]}`); // separador de miles
  } else {
    // «1.250.000» o «10.000,5»: miles con punto (o con coma), y el último, decimal.
    add(partes.join(""));
    add(`${partes.slice(0, -1).join("")}.${partes[partes.length - 1]}`);
  }
  // Cada trozo por separado también (una hora «08:15» llega como «08» y «15»).
  for (const p of partes) add(p);
  return [...fuera];
}

/** Todos los textos y números de un valor, aplanados (para sacar sus números). */
export function textoAplanado(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map(textoAplanado).join(" ");
  if (typeof v === "object") return Object.values(v as Record<string, unknown>).map(textoAplanado).join(" ");
  return "";
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* ── Números en letras ─────────────────────────────────────────────────── */

/** Cualquier número en letras salvo «un/una/uno» (que también son artículos), sobre el texto sin tildes. */
const NUMERO_EN_LETRAS =
  /\b(?:cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci[a-z]+|veinte|veinti[a-z]+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|[a-z]*cient[oa]s|quinient[oa]s|mil|millon(?:es)?)\b/g;

/** Unidades de medida: con «un», «medio» o «un par de» delante, ya son una cantidad. */
const UNIDAD_DE_MEDIDA =
  "gramos?|g|kilogramos?|kg|kilos?|miligramos?|mg|microgramos?|litros?|l|mililitros?|ml|centilitros?|cl|decilitros?|dl|kilocalorias?|kcal|calorias?|milimol(?:es)?|mmol|por ciento|%|horas?|h|minutos?|min|segundos?|kilometros?|km|metros?|m|grados?|euros?|dias?|semanas?|meses";

/** Lo que se cuenta por piezas: «un gel» vale si los datos hablan de geles; «medio gel» o «un par de geles», no. */
const CONTABLE = "vasos?|geles?|gel|botell[a-z]*|bidon(?:es)?|sorbos?|barritas?|tabletas?|capsulas?|pastillas?|comprimidos?|sobres?|latas?|platanos?|estrellas?";

const CANTIDAD_CON_UNIDAD = new RegExp(String.raw`\b(un|una|uno|medi[oa]|par|cuartos?|tercios?)\s+(?:de\s+)?(?:(${UNIDAD_DE_MEDIDA})|(${CONTABLE}))(?![a-z0-9])`, "g");

/** ½ ¼ ¾ y las demás fracciones de un carácter. */
const FRACCION = /[\u00BC-\u00BE\u2150-\u215E]/;

/** «geles» → «gel», «botellas» → «botella»: para comparar «un gel» con lo que dicen los datos. */
const raiz = (palabra: string) => palabra.replace(/(?:es|s)$/, "");

/** El primer número en letras que no sale de los datos, o null. */
function numeroEnLetras(texto: string, datos: string): string | null {
  const fraccion = FRACCION.exec(texto);
  if (fraccion && !datos.includes(fraccion[0])) return fraccion[0];
  const t = sinTildes(texto);
  const d = sinTildes(datos);
  const palabras = new Set(d.match(/[a-z]+/g) ?? []);
  for (const m of t.matchAll(NUMERO_EN_LETRAS)) if (!palabras.has(m[0])) return m[0];
  const raices = new Set([...palabras].map(raiz));
  for (const m of t.matchAll(CANTIDAD_CON_UNIDAD)) {
    const frase = m[0].replace(/\s+/g, " ");
    if (d.includes(frase)) continue;
    // «un gel», «una botella»: una pieza de algo que sale en los datos (lo que dan en un avituallamiento).
    const contable = m[3];
    if (contable && (m[1] === "un" || m[1] === "una" || m[1] === "uno") && raices.has(raiz(contable))) continue;
    return frase;
  }
  return null;
}

/**
 * ¿Puede salir `respuesta`? `deLasHerramientas`: lo que devolvieron (su
 * `paraElModelo`) en este turno. `ctx`: el del validador del informe.
 */
export function validarRespuestaDelChat(respuesta: string, deLasHerramientas: readonly unknown[], ctx: ContextoDelValidador): VeredictoDelValidador {
  const t = respuesta.trim();
  if (!t) return { ok: false, motivo: "vacia", fragmento: "" };
  if (t === NO_LO_TENGO) return { ok: true };
  if (deLasHerramientas.length === 0) return { ok: false, motivo: "sin_herramientas", fragmento: t.slice(0, 40) };

  const datos = deLasHerramientas.map(textoAplanado).join(" ");
  const permitidos = numerosDe(datos);
  for (const m of t.matchAll(/\d+(?:[.,]\d+)*/g)) {
    if (!lecturas(m[0]).some((n) => permitidos.has(n)) || !trozosPermitidos(m[0], permitidos)) {
      return { ok: false, motivo: "cifra_sin_fuente", fragmento: t.slice(Math.max(0, m.index - 12), m.index + m[0].length + 12) };
    }
  }
  const letras = numeroEnLetras(t, datos);
  if (letras) return { ok: false, motivo: "numero_en_letras", fragmento: letras };
  const prohibidas = buscarFrasesProhibidas(t, ctx);
  if (prohibidas.length > 0) return { ok: false, motivo: "frase_prohibida", fragmento: prohibidas[0]!.fragmento };
  return { ok: true };
}

/**
 * Un número con decimales tiene que salir ENTERO, no a trozos: «2,5» no vale
 * porque las herramientas digan «2» y «5» por separado. Las horas (08:15) no
 * tienen este problema: el «:» las parte en dos números.
 */
function trozosPermitidos(token: string, permitidos: Set<string>): boolean {
  if (!/[.,]/.test(token)) return true;
  const partes = token.split(/[.,]/);
  const enteras = [partes.join(""), `${partes.slice(0, -1).join("")}.${partes[partes.length - 1]}`, `${partes[0]}.${partes.slice(1).join("")}`];
  return enteras.some((s) => permitidos.has(String(Number(s))));
}

/** Lo que se enseña: la respuesta si pasa; si no, «eso no lo tengo». */
export function respuestaQueSale(respuesta: string, deLasHerramientas: readonly unknown[], ctx: ContextoDelValidador): { texto: string; veredicto: VeredictoDelValidador } {
  const veredicto = validarRespuestaDelChat(respuesta, deLasHerramientas, ctx);
  return { texto: veredicto.ok ? respuesta.trim() : NO_LO_TENGO, veredicto };
}
