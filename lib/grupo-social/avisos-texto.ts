/**
 * EL TEXTO de los avisos push del grupo que emite Nexo (spec
 * `entrenos-online/docs/specs/grupo-social/PLAN.md`, «Avisos push»):
 *  - Aplauso → al dueño, agrupado (la base da como mucho uno cada
 *    `ventanaAplausosHoras`): «Luis y 2 más te aplauden».
 *  - Comentario → al dueño: «Luis comentó tu Rodaje», y el comentario.
 * Los dos llevan a `/grupo`; el `tag` hace que uno nuevo sustituya al
 * anterior del mismo tipo en vez de apilarse.
 *
 * PURO; lo prueba `avisos-texto.test.ts`. Lo usa `avisos.ts`.
 */

import { truncateForPush, type ChatPushPayload } from "@/lib/push/payload";

export const URL_AVISO_GRUPO = "/grupo";
export const TAG_APLAUSO = "grupo-aplauso";
export const TAG_COMENTARIO = "grupo-comentario";

/** Título de todos los avisos del grupo. */
export const TITULO_AVISO_GRUPO = "Tu grupo";

/**
 * «Luis te aplaude», «Luis y Ana te aplauden», «Luis y 2 más te aplauden».
 * `autores` llega de la base con el último primero (hasta 3); `total`, los
 * distintos que aplaudieron desde el último aviso.
 */
export function textoDeAplausos(autores: readonly string[] | null | undefined, total: number | null | undefined): string {
  const nombres = (autores ?? []).map((a) => a.trim()).filter(Boolean);
  const n = Math.max(total ?? 0, nombres.length);
  if (nombres.length === 0) return n > 1 ? `${n} compañeros te aplauden` : "Un compañero te aplaude";
  if (n <= 1) return `${nombres[0]} te aplaude`;
  if (n === 2 && nombres.length >= 2) return `${nombres[0]} y ${nombres[1]} te aplauden`;
  return `${nombres[0]} y ${n - 1} más te aplauden`;
}

export function avisoDeAplausos(autores: readonly string[] | null | undefined, total: number | null | undefined): ChatPushPayload {
  return {
    title: TITULO_AVISO_GRUPO,
    body: textoDeAplausos(autores, total),
    url: URL_AVISO_GRUPO,
    tag: TAG_APLAUSO,
  };
}

/**
 * «Luis comentó tu Rodaje suave: ¡qué bien!». `nombreDelItem` viene ya
 * escrito («tu Rodaje suave», «tu entreno», `pantalla.ts`).
 */
export function avisoDeComentario(autor: string | null | undefined, nombreDelItem: string, comentario: string): ChatPushPayload {
  const quien = autor?.trim() || "Un compañero";
  return {
    title: TITULO_AVISO_GRUPO,
    body: truncateForPush(`${quien} comentó ${nombreDelItem}: ${comentario}`),
    url: URL_AVISO_GRUPO,
    tag: TAG_COMENTARIO,
  };
}
