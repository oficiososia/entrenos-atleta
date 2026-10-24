/**
 * «Mandar a mi reloj» — lo que ve el atleta según lo que contesta la app del
 * ENTRENADOR. PURO; lo prueba `mandar-a-mi-reloj.test.ts`.
 *
 * El envío no se hace aquí: esta app no tiene (ni debe tener) la clave del
 * entrenador. La server action `mandar-a-mi-reloj-actions.ts` llama a
 * `POST /api/atleta/publicar` de `entrenos-online` con el JWT del atleta, y
 * allí se compone con el MISMO compositor que usa «Al reloj» del entrenador
 * (`lib/publish/mandar-a-mi-reloj.ts` de ese repo). El contrato de la
 * respuesta es `RespuestaMandar` (`mandar-a-mi-reloj-reglas.ts` de ese repo):
 * si cambia allí, cambia aquí.
 */

import type { RelojDelAtleta } from "@/lib/intervals-icu/platforms";

export type ResultadoMandar =
  | "enviado"
  | "ya-estaba"
  | "nada"
  | "sin-icu"
  | "no-aceptado"
  | "limitado"
  | "error";

export interface RespuestaMandar {
  resultado: ResultadoMandar;
  enviadas?: number;
  yaEstaban?: number;
  fallidas?: number;
  reintentarEnS?: number;
  /** ¿Le llega a SU reloj? Ausente = no se sabe. */
  reloj?: RelojDelAtleta;
}

/** Lo que pinta el botón debajo de sí mismo. */
export interface AvisoMandar {
  tono: "ok" | "info" | "error";
  texto: string;
  /** A dónde lleva el enlace, si lo hay (el asistente de conexiones). */
  enlace?: { href: string; texto: string };
}

const RELOJES = new Set<RelojDelAtleta>(["recibe", "garmin-sin-entrenos", "sin-reloj"]);

const RESULTADOS = new Set<ResultadoMandar>(["enviado", "ya-estaba", "nada", "sin-icu", "no-aceptado", "limitado", "error"]);

/** Cuerpo de la respuesta (lo que sea) → `RespuestaMandar`; lo que no se entienda, error. */
export function leerRespuesta(cuerpo: unknown): RespuestaMandar {
  if (!cuerpo || typeof cuerpo !== "object") return { resultado: "error" };
  const r = cuerpo as Record<string, unknown>;
  if (typeof r.resultado !== "string" || !RESULTADOS.has(r.resultado as ResultadoMandar)) return { resultado: "error" };
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);
  return {
    resultado: r.resultado as ResultadoMandar,
    enviadas: num(r.enviadas),
    yaEstaban: num(r.yaEstaban),
    fallidas: num(r.fallidas),
    reintentarEnS: num(r.reintentarEnS),
    ...(typeof r.reloj === "string" && RELOJES.has(r.reloj as RelojDelAtleta) ? { reloj: r.reloj as RelojDelAtleta } : {}),
  };
}

const INTEGRACIONES = { href: "/integraciones", texto: "Conectar" };

/**
 * Ya está en su calendario de intervals.icu, pero sabemos que su reloj no lo
 * recibe: decirle «Enviado a tu reloj» sería mentira (el caso del 24-oct). El
 * enlace lleva al asistente, que se para en el paso que le falta.
 */
function avisoSinReloj(r: RespuestaMandar, sinMandar: string): AvisoMandar | null {
  const enCalendario = r.resultado === "ya-estaba" ? "Ya estaba en tu calendario de intervals.icu" : "Está en tu calendario de intervals.icu";
  if (r.reloj === "garmin-sin-entrenos") {
    return {
      tono: "info",
      texto: `${enCalendario}, pero tu Garmin no recibe entrenos: activa «Upload planned workouts».${sinMandar}`,
      enlace: { href: "/integraciones", texto: "Cómo se hace" },
    };
  }
  if (r.reloj === "sin-reloj") {
    return {
      tono: "info",
      texto: `${enCalendario}, pero no tienes ningún reloj que reciba entrenos.${sinMandar}`,
      enlace: { href: "/integraciones", texto: "Enlazar mi reloj" },
    };
  }
  return null;
}

/** El aviso, en tú y corto. */
export function avisoDe(r: RespuestaMandar): AvisoMandar {
  const sinMandar = r.fallidas ? ` ${r.fallidas === 1 ? "1 no se ha podido mandar" : `${r.fallidas} no se han podido mandar`}.` : "";
  if (r.resultado === "enviado" || r.resultado === "ya-estaba") {
    const sinReloj = avisoSinReloj(r, sinMandar);
    if (sinReloj) return sinReloj;
  }
  switch (r.resultado) {
    case "enviado":
      return { tono: "ok", texto: `Enviado a tu reloj.${sinMandar}` };
    case "ya-estaba":
      return { tono: "ok", texto: `Ya estaba en tu reloj.${sinMandar}` };
    case "nada":
      return { tono: "info", texto: "No hay entrenos que mandar." };
    case "sin-icu":
      return { tono: "info", texto: "Conecta intervals.icu para mandarlo a tu reloj.", enlace: INTEGRACIONES };
    case "no-aceptado":
      return {
        tono: "info",
        texto: "Aún no has aceptado a tu entrenador en intervals.icu. O conecta tu cuenta aquí.",
        enlace: INTEGRACIONES,
      };
    case "limitado":
      return {
        tono: "info",
        texto: r.reintentarEnS && r.reintentarEnS > 60
          ? `Espera ${Math.ceil(r.reintentarEnS / 60)} min y vuelve a probar.`
          : "Espera un momento y vuelve a probar.",
      };
    default:
      return { tono: "error", texto: `No se ha podido mandar. Vuelve a probar.${sinMandar}` };
  }
}
