// `import type` se borra en compilación, así que esto NO arrastra el
// `import "server-only"` de `goal-events.ts` al cliente.
import type { GoalSport } from "./goal-events";

/**
 * La distancia del evento objetivo.
 *
 * Vive aparte de `goal-events.ts` porque ese fichero es `server-only` y el
 * formulario que ofrece estas opciones corre en el cliente.
 *
 * Los códigos son los EXACTOS de `lib/periodization/goal-events-queries.ts` en
 * el repo del entrenador. No es un detalle: `distanceToBand` compara contra dos
 * conjuntos cerrados —`{70.3, ironman, marathon, half_marathon, ultra}` es
 * larga y `{sprint, olympic, 5k, 10k}` es corta— y cualquier otra cosa cae a la
 * banda genérica «all» SIN avisar. Escribir aquí «media_maraton» en vez de
 * `half_marathon` no daría error: daría un plan peor, en silencio.
 *
 * Y eso es justo lo que esta pantalla viene a arreglar: hasta hoy el atleta
 * podía crear su carrera sin distancia, y el pico de un olímpico se sembraba
 * sin Z5.
 */
export type GoalDistance =
  | "sprint"
  | "olympic"
  | "70.3"
  | "ironman"
  | "half_marathon"
  | "marathon"
  | "5k"
  | "10k"
  | "ultra"
  | "custom";

/**
 * Espejo de `lib/periodization/distance-options.ts`. `custom` no declara
 * deportes porque vale para todos — y es la única que le queda a natación y
 * ciclismo, que no tienen distancias canónicas en el modelo.
 */
export const DISTANCIAS: ReadonlyArray<{
  value: GoalDistance;
  label: string;
  sports: readonly GoalSport[];
}> = [
  { value: "sprint", label: "Sprint", sports: ["triathlon", "duathlon"] },
  { value: "olympic", label: "Olímpico", sports: ["triathlon", "duathlon"] },
  { value: "70.3", label: "Medio Ironman (70.3)", sports: ["triathlon"] },
  { value: "ironman", label: "Ironman", sports: ["triathlon"] },
  { value: "5k", label: "5K", sports: ["run"] },
  { value: "10k", label: "10K", sports: ["run"] },
  { value: "half_marathon", label: "Media maratón", sports: ["run"] },
  { value: "marathon", label: "Maratón", sports: ["run"] },
  { value: "ultra", label: "Ultra", sports: ["run"] },
  { value: "custom", label: "Otra", sports: [] },
];

/** Las que aplican a ese deporte. Sin deporte elegido, todas. */
export function distanciasDe(sport: GoalSport | "") {
  if (!sport) return DISTANCIAS;
  return DISTANCIAS.filter((d) => d.sports.length === 0 || d.sports.includes(sport));
}

export function esDistanciaValida(valor: string): valor is GoalDistance {
  return DISTANCIAS.some((d) => d.value === valor);
}

export function etiquetaDistancia(valor: GoalDistance): string {
  return DISTANCIAS.find((d) => d.value === valor)?.label ?? valor;
}
