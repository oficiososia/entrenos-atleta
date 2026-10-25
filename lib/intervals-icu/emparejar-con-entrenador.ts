/**
 * emparejar-con-entrenador.ts — «¿ya me ve mi entrenador?»: lo que contesta el
 * «Ya lo he hecho» del paso «Añade a tu entrenador» del asistente de
 * `/integraciones`, y lo que se le dice al atleta. PURO; lo prueba
 * `emparejar-con-entrenador.test.ts`.
 *
 * Por qué (24-oct): el primer atleta real del alta añadió a su entrenador en
 * intervals.icu y aun así el entrenador tuvo que enlazarlo a mano. Ahora, al
 * pulsarlo, la app del entrenador (`POST /api/atleta/emparejar` de
 * `entrenos-online`, `lib/intervals/emparejado-automatico.ts`) busca su cuenta
 * en su lista de intervals.icu y, si encaja sin dudas, le enlaza EN EL ACTO.
 * El contrato de esa ruta está en su cabecera: si cambia allí, cambia aquí.
 *
 * La llamada la hace `emparejar-con-entrenador-actions.ts`.
 */

import type { RelojDelAtleta } from "@/lib/intervals-icu/platforms";

export type RespuestaEmparejar =
  | { resultado: "emparejado"; reloj: RelojDelAtleta | null }
  | { resultado: "ya-emparejado" }
  /** Aún no está en la lista de su entrenador: no ha mandado la solicitud o no se la han aceptado. */
  | { resultado: "pendiente" }
  /** Está, pero no de forma inequívoca: lo termina su entrenador. */
  | { resultado: "ambiguo" }
  | { resultado: "limitado" }
  /** La app del entrenador aún no tiene la ruta (404/405). */
  | { resultado: "no-disponible" }
  | { resultado: "error" };

const RELOJES = new Set<RelojDelAtleta>(["recibe", "garmin-sin-entrenos", "sin-reloj"]);

/** Código y cuerpo de `/api/atleta/emparejar` → `RespuestaEmparejar`; lo que no se entienda, error. */
export function leerRespuestaEmparejar(status: number, cuerpo: unknown): RespuestaEmparejar {
  if (status === 404 || status === 405) return { resultado: "no-disponible" };
  if (status === 429) return { resultado: "limitado" };
  if (status < 200 || status >= 300 || !cuerpo || typeof cuerpo !== "object") return { resultado: "error" };
  const r = cuerpo as Record<string, unknown>;
  if (r.resultado === "emparejado") {
    const reloj =
      typeof r.reloj === "string" && RELOJES.has(r.reloj as RelojDelAtleta) ? (r.reloj as RelojDelAtleta) : null;
    return { resultado: "emparejado", reloj };
  }
  // A la app del entrenador le falta su clave de intervals.icu: como si no tuviera la ruta.
  if (r.resultado === "sin-configurar") return { resultado: "no-disponible" };
  if (
    r.resultado === "ya-emparejado" ||
    r.resultado === "pendiente" ||
    r.resultado === "ambiguo" ||
    r.resultado === "limitado"
  ) {
    return { resultado: r.resultado };
  }
  return { resultado: "error" };
}

export interface AvisoEmparejar {
  tono: "ok" | "info" | "error";
  texto: string;
  /** ¿Se apunta su «Ya lo he hecho»? NO cuando su entrenador aún no le tiene: el paso sigue pendiente. */
  marcar: boolean;
  /** ¿El botón pasa a «Comprobar de nuevo»? */
  reintentar: boolean;
}

/** Lo que se le dice al atleta tras pulsar «Ya lo he hecho». En tú y corto. */
export function avisoDeEmparejar(r: RespuestaEmparejar): AvisoEmparejar {
  switch (r.resultado) {
    case "emparejado":
    case "ya-emparejado":
      return { tono: "ok", texto: "Listo, tu entrenador ya te ve.", marcar: true, reintentar: false };
    case "pendiente":
      return {
        tono: "info",
        texto:
          "Tu entrenador aún no ha aceptado tu solicitud en intervals.icu. Si todavía no se la has enviado, pulsa «Añadir a mi entrenador». Cuando la acepte, vuelve a comprobarlo.",
        marcar: false,
        reintentar: true,
      };
    case "ambiguo":
      return {
        tono: "info",
        texto: "Tu entrenador ya tiene tu solicitud; él terminará de enlazarte.",
        marcar: true,
        reintentar: false,
      };
    case "limitado":
      return { tono: "info", texto: "Espera un momento y vuelve a probar.", marcar: false, reintentar: true };
    case "no-disponible":
      return { tono: "info", texto: "Apuntado. Tu entrenador terminará de enlazarte.", marcar: true, reintentar: false };
    default:
      return { tono: "error", texto: "No hemos podido comprobarlo. Vuelve a probar.", marcar: false, reintentar: true };
  }
}
