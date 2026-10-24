/**
 * reloj-del-atleta.ts — «¿le llega a mi reloj?»: lo que contesta la
 * comprobación del paso «Activa el envío de entrenos al reloj» del asistente
 * de `/integraciones`, y lo que se le dice al atleta. PURO; lo prueba
 * `reloj-del-atleta.test.ts`.
 *
 * La comprobación la hace `reloj-del-atleta-actions.ts`: con SU permiso de
 * OAuth si nos lo dio; si no, pidiéndoselo a la app del entrenador
 * (`POST /api/atleta/conexiones` de `entrenos-online`), que lee con la misma
 * credencial con que le publica. El contrato de esa ruta está en su cabecera:
 * si cambia allí, cambia aquí.
 */

import type { RelojDelAtleta } from "@/lib/intervals-icu/platforms";

export type RespuestaComprobar =
  | { resultado: "comprobado"; reloj: RelojDelAtleta }
  /** Sin intervals.icu enlazado (todavía no le ha añadido su entrenador). */
  | { resultado: "sin-icu" }
  /** Su entrenador no puede leerle: no le ha aceptado en intervals.icu. */
  | { resultado: "no-aceptado" }
  | { resultado: "limitado" }
  /** La app del entrenador no tiene aún la ruta (404/405): no se puede comprobar. */
  | { resultado: "no-disponible" }
  | { resultado: "error" };

const RELOJES = new Set<RelojDelAtleta>(["recibe", "garmin-sin-entrenos", "sin-reloj"]);

/** `base` + `/api/atleta/<ruta>`, sin barras dobles. */
export function urlDeLaRutaDelAtleta(base: string, ruta: string): string {
  return `${base.replace(/\/+$/, "")}/api/atleta/${ruta.replace(/^\/+/, "")}`;
}

/** Código y cuerpo de `/api/atleta/conexiones` → `RespuestaComprobar`; lo que no se entienda, error. */
export function leerRespuestaComprobar(status: number, cuerpo: unknown): RespuestaComprobar {
  // Sin la ruta desplegada, su app contesta 404 o 405 (el POST cae en otra cosa).
  if (status === 404 || status === 405) return { resultado: "no-disponible" };
  if (status === 429) return { resultado: "limitado" };
  if (status < 200 || status >= 300 || !cuerpo || typeof cuerpo !== "object") return { resultado: "error" };
  const r = cuerpo as Record<string, unknown>;
  if (r.resultado === "comprobado") {
    return typeof r.reloj === "string" && RELOJES.has(r.reloj as RelojDelAtleta)
      ? { resultado: "comprobado", reloj: r.reloj as RelojDelAtleta }
      : { resultado: "error" };
  }
  if (r.resultado === "sin-icu" || r.resultado === "no-aceptado" || r.resultado === "limitado") {
    return { resultado: r.resultado };
  }
  return { resultado: "error" };
}

export interface AvisoComprobar {
  tono: "ok" | "info" | "error";
  texto: string;
  /**
   * ¿Se apunta su «Ya lo he activado»? Solo cuando NO se ha podido comprobar
   * por algo que no es culpa suya: lo comprobado manda sobre lo marcado
   * (`lib/integraciones/pasos.ts`), así que si después se comprueba que no,
   * el paso vuelve a quedar pendiente.
   */
  marcar: boolean;
}

/** Lo que se le dice al atleta tras pulsar «Ya lo he activado». En tú y corto. */
export function avisoDeComprobar(r: RespuestaComprobar): AvisoComprobar {
  switch (r.resultado) {
    case "comprobado":
      if (r.reloj === "recibe") return { tono: "ok", texto: "Comprobado: tus entrenos ya llegan a tu reloj.", marcar: true };
      if (r.reloj === "garmin-sin-entrenos") {
        return {
          tono: "info",
          texto: "Aún no está: tu Garmin sigue enlazado solo para actividades. Marca «Upload planned workouts» y acepta el permiso de Garmin.",
          marcar: false,
        };
      }
      return { tono: "info", texto: "Aún no vemos ningún reloj que reciba entrenos en tu intervals.icu.", marcar: false };
    case "sin-icu":
    case "no-aceptado":
      return {
        tono: "info",
        texto: "Lo comprobaremos cuando tu entrenador te tenga enlazado. Sigue con el paso siguiente.",
        marcar: true,
      };
    case "no-disponible":
      return { tono: "info", texto: "Apuntado. Todavía no podemos comprobarlo desde aquí.", marcar: true };
    case "limitado":
      return { tono: "info", texto: "Espera un momento y vuelve a probar.", marcar: false };
    default:
      return { tono: "error", texto: "No hemos podido comprobarlo. Vuelve a probar.", marcar: false };
  }
}
