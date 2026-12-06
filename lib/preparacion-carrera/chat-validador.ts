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
 * Los números (2 y 3) los mira `motor/numeros.ts`: el MISMO comprobador que
 * las enmiendas del entrenador (MOTOR-UNICO.md §9, D3).
 *
 * Puro. Lo llama `chat-ia.ts`.
 */

import "server-only";

import { NO_LO_TENGO, type DatosDelChat } from "./chat-modelo";
import { buscarFrasesProhibidas, type ContextoDelValidador } from "./frases-prohibidas";
import { cifraSinFuente, numeroEnLetras, numerosDe, textoAplanado } from "./motor/numeros";
import { marcasDeLasTomas } from "./tomas";

export type MotivoDeRechazo = "sin_herramientas" | "cifra_sin_fuente" | "numero_en_letras" | "frase_prohibida" | "vacia";

export type VeredictoDelValidador = { ok: true } | { ok: false; motivo: MotivoDeRechazo; fragmento: string };

/**
 * Un VEREDICTO sobre un producto («te sirve», «no te sirven», «probablemente
 * es…»): al atleta no le llega ni del informe ni del chat (validación legal
 * 29-nov, VALIDACION-SALUD-CONSUMO §9: LCD arts. 9-10). Sobre lo que da la
 * carrera, la frase neutra de la herramienta (`para_ti`).
 */
const VEREDICTO_DE_PRODUCTO = /\b(?:no\s+)?te\s+sirven?\b|\bprobablemente\s+(?:es|sea|son)\b/i;

/** Claves de los resultados de las herramientas que no son fuente de cifras (el nombre de la carrera). */
const CLAVES_SIN_CIFRAS: ReadonlySet<string> = new Set(["carrera"]);

/**
 * ¿Puede salir `respuesta`? `deLasHerramientas`: lo que devolvieron (su
 * `paraElModelo`) en este turno. `ctx`: el del validador del informe.
 */
export function validarRespuestaDelChat(respuesta: string, deLasHerramientas: readonly unknown[], ctx: ContextoDelValidador): VeredictoDelValidador {
  const t = respuesta.trim();
  if (!t) return { ok: false, motivo: "vacia", fragmento: "" };
  if (t === NO_LO_TENGO) return { ok: true };
  if (deLasHerramientas.length === 0) return { ok: false, motivo: "sin_herramientas", fragmento: t.slice(0, 40) };

  const datos = deLasHerramientas.map((x) => textoAplanado(x)).join(" ");
  // Las cifras permitidas, SIN el nombre de la carrera (va en cada `dato_de_la_prueba`):
  // «Ironman 500» no autoriza a decir «500 ml». Sus palabras sí cuentan para las letras.
  const conCifras = deLasHerramientas.map((x) => textoAplanado(x, CLAVES_SIN_CIFRAS)).join(" ");
  const sinFuente = cifraSinFuente(t, numerosDe(conCifras));
  if (sinFuente !== null) return { ok: false, motivo: "cifra_sin_fuente", fragmento: sinFuente };
  const letras = numeroEnLetras(t, datos);
  if (letras) return { ok: false, motivo: "numero_en_letras", fragmento: letras };
  const prohibidas = buscarFrasesProhibidas(t, ctx);
  if (prohibidas.length > 0) return { ok: false, motivo: "frase_prohibida", fragmento: prohibidas[0]!.fragmento };
  const deMarca = VEREDICTO_DE_PRODUCTO.exec(t);
  if (deMarca) return { ok: false, motivo: "frase_prohibida", fragmento: deMarca[0] };
  return { ok: true };
}

/**
 * El contexto de las frases prohibidas para el chat, del plan del informe
 * (como `contextoDelValidador` de `motor/redaccion.ts` en entrenos-online). Las
 * MARCAS: solo las que están en los datos de ESTE informe (las suyas y las de
 * la carrera, `marcasDeLasTomas`, NUTRICION-TOMAS §7), y ninguna si el
 * entrenador ocultó «Hidratos, bebida y sodio». Cualquier otra se rechaza.
 */
export function contextoDelValidadorDelChat(d: DatosDelChat): ContextoDelValidador {
  const plan = d.cifras?.plan;
  return {
    hayCarga: !!plan?.carga.aplica,
    hayPrevision: (plan?.clima.origen ?? d.cifras?.clima?.origen) === "prevision",
    marcasPermitidas: (d.ocultas ?? []).includes("nutricion") ? [] : marcasDeLasTomas(plan?.tomas),
  };
}

/** Lo que se enseña: la respuesta si pasa; si no, «eso no lo tengo». */
export function respuestaQueSale(respuesta: string, deLasHerramientas: readonly unknown[], ctx: ContextoDelValidador): { texto: string; veredicto: VeredictoDelValidador } {
  const veredicto = validarRespuestaDelChat(respuesta, deLasHerramientas, ctx);
  return { texto: veredicto.ok ? respuesta.trim() : NO_LO_TENGO, veredicto };
}
