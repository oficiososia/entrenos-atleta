/**
 * traer-al-momento.ts — lo que contesta la app del ENTRENADOR cuando el atleta
 * pide lo que ha entrenado sin esperar al cron (`POST /api/atleta/traer` de
 * `entrenos-online`, `lib/intervals/traer-al-momento.ts`: la traída por
 * atleta del cron, con el emparejado y el casado con su sesión del plan). PURO;
 * lo prueba `traer-al-momento.test.ts`.
 *
 * Por qué (26-oct): Gonzalo corrió a las 10:44 y su entreno siguió
 * «Planificado» todo el día, porque solo se traía en el cron de las 05:00 UTC.
 * Ahora se pide al abrir «Hoy» y al pulsar «Marcar hecho»: si la actividad
 * llega, el entreno queda hecho CON sus datos en vez de marcado sin datos.
 *
 * El contrato de esa ruta está en su cabecera: si cambia allí, cambia aquí.
 * La llamada la hace `traer-al-momento-actions.ts`.
 */

export type RespuestaTraer =
  | { resultado: "traidas"; nuevas: number }
  /** Se le trajo hace poco: el servidor no vuelve a preguntar. */
  | { resultado: "al-dia" }
  | { resultado: "sin-emparejar" }
  /** La app del entrenador no tiene la ruta o le falta su clave. */
  | { resultado: "no-disponible" }
  | { resultado: "limitado" }
  | { resultado: "error" };

/** Código y cuerpo de `/api/atleta/traer` → `RespuestaTraer`; lo que no se entienda, error. */
export function leerRespuestaTraer(status: number, cuerpo: unknown): RespuestaTraer {
  if (status === 404 || status === 405) return { resultado: "no-disponible" };
  if (status === 429) return { resultado: "limitado" };
  if (status < 200 || status >= 300 || !cuerpo || typeof cuerpo !== "object") return { resultado: "error" };
  const r = cuerpo as Record<string, unknown>;
  if (r.resultado === "traidas") {
    const n = typeof r.nuevas === "number" && Number.isFinite(r.nuevas) && r.nuevas > 0 ? Math.floor(r.nuevas) : 0;
    return { resultado: "traidas", nuevas: n };
  }
  if (r.resultado === "sin-configurar") return { resultado: "no-disponible" };
  if (r.resultado === "al-dia" || r.resultado === "sin-emparejar" || r.resultado === "limitado") {
    return { resultado: r.resultado };
  }
  return { resultado: "error" };
}

/** ¿Entró algo nuevo? (y hay que refrescar la pantalla). Pura. */
export function hayNuevas(r: RespuestaTraer): boolean {
  return r.resultado === "traidas" && r.nuevas > 0;
}

/** El aviso del botón «Traer ahora» de Actividades (pulsado a mano). Pura. */
export function fraseTraer(r: RespuestaTraer): string {
  switch (r.resultado) {
    case "traidas":
      if (r.nuevas === 0) return "Ya lo tenías todo: nada nuevo.";
      return r.nuevas === 1 ? "1 entreno nuevo." : `${r.nuevas} entrenos nuevos.`;
    case "al-dia":
    case "limitado":
      return "Acabas de traerlos: prueba en un minuto.";
    case "sin-emparejar":
      return "Tu entrenador aún no te ve en intervals.icu.";
    case "no-disponible":
      return "Ahora no se puede. Llegarán solos por la mañana.";
    case "error":
      return "No se ha podido traer. Inténtalo de nuevo.";
  }
}
