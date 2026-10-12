/**
 * El VOCABULARIO del evento objetivo en la app del atleta: qué DEPORTE es
 * (`athlete_goal_events.sport`) y qué DISTANCIA (`.distance`), con sus
 * etiquetas. UN sitio en esta app: el tipo, la validación de la server action,
 * las opciones del formulario y la etiqueta de la fila salen de aquí. Hasta el
 * 12-oct la lista de deportes estaba escrita cuatro veces (el tipo y su
 * `coerceSport` en goal-events.ts, un `Set` en las actions, las opciones del
 * formulario y las etiquetas de la fila — que llamaba «Carrera» a lo que el
 * formulario llamaba «Carrera a pie»).
 *
 * Vive aparte de `goal-events.ts` porque ese fichero es `server-only` y el
 * formulario que ofrece estas opciones corre en el cliente.
 *
 * Los CÓDIGOS son los EXACTOS de `lib/periodization/vocabulario-modalidad.ts`
 * en el repo del entrenador (DEPORTES_EVENTO, DISTANCIAS_EVENTO), que es donde
 * vive el traductor al deporte del motor. No es un detalle: `distanceToBand`
 * compara contra dos conjuntos cerrados —`{70.3, ironman, marathon,
 * half_marathon, ultra}` es larga y `{sprint, olympic, 5k, 10k}` es corta— y
 * cualquier otra cosa cae a la banda genérica «all» SIN avisar. Escribir aquí
 * «media_maraton» en vez de `half_marathon` no daría error: daría un plan
 * peor, en silencio. Las ETIQUETAS sí son de esta app (le hablan al atleta).
 */

/** Vocabulario CERRADO de `athlete_goal_events.sport`. */
export const DEPORTES = ["triathlon", "run", "bike", "swim", "duathlon", "other"] as const;

export type GoalSport = (typeof DEPORTES)[number];

export const ETIQUETA_DEPORTE: Record<GoalSport, string> = {
  triathlon: "Triatlón",
  run: "Carrera a pie",
  bike: "Ciclismo",
  swim: "Natación",
  duathlon: "Duatlón",
  other: "Otro",
};

/** Opciones del selector de deporte, en su orden. */
export const OPCIONES_DEPORTE: ReadonlyArray<{ value: GoalSport; label: string }> = DEPORTES.map(
  (value) => ({ value, label: ETIQUETA_DEPORTE[value] }),
);

export function esDeporteValido(valor: string | null | undefined): valor is GoalSport {
  return valor != null && (DEPORTES as readonly string[]).includes(valor);
}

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
