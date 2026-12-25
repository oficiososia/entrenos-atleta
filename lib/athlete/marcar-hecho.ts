import type { AssignmentStatus } from "@/lib/athlete/queries";

/**
 * «Marcar hecho»: CÓMO se presenta el botón y CUÁNDO se celebra. Puro: ni
 * consultas ni React.
 *
 * La regla (fase 2 del trabajo de tacto, 30-oct-2026): la sesión de HOY que
 * está por hacer es LA acción de la pantalla, así que su «Marcar hecho» pasa a
 * principal y grande; en el detalle del día, si es la ÚNICA pendiente de hoy,
 * además se queda fija abajo en el móvil. Con varias pendientes hoy no se fija
 * ninguna (¿cuál?): cada tarjeta lleva su botón grande en línea. Un día pasado
 * o futuro, todo como siempre.
 *
 * «Hoy» lo decide quien llama, con el MISMO criterio que el resto de la app:
 * `todayIso()` de `lib/athlete/agenda.ts` (la fecha local del servidor). Aquí
 * solo llega el booleano.
 *
 * Lo llaman `components/hoy/hoy-screen.tsx` (la sesión en foco de «Hoy», que
 * trata «fija» como «principal»: allí no hay tarjeta larga que recorrer) y
 * `components/agenda/estado-de-la-sesion.tsx` (el hook que comparten «Hoy» y
 * la ficha de la sesión, `components/detalle-sesion/ficha-de-sesion.tsx`).
 */

/** El texto de siempre, para los días que no son hoy. */
export const TEXTO_MARCAR_HECHO = "Marcar hecho";

/** El de la sesión de hoy, cuando es la acción principal. Cambiarlo aquí basta. */
export const TEXTO_HECHO_DE_HOY = "Hecho según el plan";

/**
 * · `normal` — secundario, tamaño de siempre, «Marcar hecho».
 * · `principal` — el botón principal grande, en línea.
 * · `fija` — el principal grande y, en el móvil, pegado abajo.
 */
export type PresentacionDelHecho = "normal" | "principal" | "fija";

export function presentacionDelHecho({
  esHoy,
  status,
  pendientesDelDia,
}: {
  /** ¿La sesión es de hoy? */
  esHoy: boolean;
  /** Su estado. Solo lo pendiente (`planned`) sube a principal. */
  status: AssignmentStatus;
  /** Cuántas sesiones del día siguen pendientes, contando esta. */
  pendientesDelDia: number;
}): PresentacionDelHecho {
  if (!esHoy || status !== "planned") return "normal";
  return pendientesDelDia === 1 ? "fija" : "principal";
}

export function textoDelHecho(p: PresentacionDelHecho): string {
  return p === "normal" ? TEXTO_MARCAR_HECHO : TEXTO_HECHO_DE_HOY;
}

/**
 * ¿Marcar ESTA sesión deja el día sin nada pendiente? Es lo único que se
 * celebra (un destello, una vez). La última de la SEMANA no añade un caso: si
 * deja la semana sin nada pendiente, también deja su día.
 */
export function esLaUltimaPendiente({
  status,
  pendientesDelDia,
}: {
  status: AssignmentStatus;
  pendientesDelDia: number;
}): boolean {
  return status === "planned" && pendientesDelDia === 1;
}
