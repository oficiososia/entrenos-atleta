import { parseIso } from "./agenda";
import { proximaCarrera, type EventoParaElPanel } from "./panel-de-hoy";

/**
 * La carrera que va en el hero de `/objetivos` (Amanecer, 2-nov-2026) y los
 * días que le faltan. Puro; lo llama `app/(app)/objetivos/page.tsx`.
 *
 * El hero es la carrera OBJETIVO: la A más cercana de hoy en adelante (la «A»
 * es «Carrera objetivo» en el alta, `event-form.tsx`). Sin ninguna A por
 * delante, la que viene, con la misma regla que «Tu próxima carrera» de Hoy
 * (`proximaCarrera`), y `objetivo: false` para que el rótulo no la llame
 * objetivo. Sin carreras por delante, `null`.
 */
export function carreraDelHero<E extends EventoParaElPanel>(
  eventos: readonly E[],
  hoy: string,
): { carrera: E; objetivo: boolean } | null {
  const a = proximaCarrera(
    eventos.filter((e) => e.priority === "A"),
    hoy,
  ).siguiente;
  if (a) return { carrera: a, objetivo: true };
  const siguiente = proximaCarrera(eventos, hoy).siguiente;
  return siguiente ? { carrera: siguiente, objetivo: false } : null;
}

/** Días enteros de `hoy` a la carrera (0 = hoy; negativos, si ya pasó). */
export function diasHasta(eventoIso: string, hoy: string): number {
  return Math.round((parseIso(eventoIso).getTime() - parseIso(hoy).getTime()) / 86_400_000);
}
