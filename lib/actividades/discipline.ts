// ESPEJO de entrenos-online/lib/actividades/discipline.ts — adaptado: + DISCIPLINE_META, las etiquetas que pinta la app del atleta; y `esDeporteDeFuerza`, copiado de entrenos-online/lib/actividades/discipline.ts. Un arreglo aquí debe llevarse allí (y al revés).
import type { DisciplineCode } from "@/lib/workouts/stringify";

/**
 * Nombre legible de cada disciplina.
 *
 * Llevaba además `emoji` y una paleta propia (`bg`/`fg`/`ring` en clases fijas
 * de Tailwind) — la QUINTA paleta de disciplina del repo, sin variante oscura
 * y sin un solo consumidor: en toda la app solo se leía `.label`. El color de
 * disciplina vive ahora en `lib/design/tokens.ts` (`DISCIPLINE_TEXT`/`_BG`),
 * que sí tiene par claro/oscuro. Los emojis se sustituyeron hace tiempo por
 * los iconos de `components/icons/sport.tsx`.
 */
export const DISCIPLINE_META: Record<DisciplineCode, { label: string }> = {
  natacion: { label: "Natación" },
  ciclismo: { label: "Ciclismo" },
  carrera: { label: "Carrera" },
};

/** Mapea el `sport_type` (vocabulario común: `Run`, `Ride`, `Swim`…) a la disciplina interna. */
export function sportToDiscipline(
  sport: string | null | undefined,
): DisciplineCode | null {
  if (!sport) return null;
  switch (sport) {
    case "Run":
    case "TrailRun":
    case "VirtualRun":
      return "carrera";
    case "Ride":
    case "VirtualRide":
    case "GravelRide":
    case "MountainBikeRide":
    case "EBikeRide":
    case "EMountainBikeRide":
      return "ciclismo";
    case "Swim":
    // Aguas abiertas también es nado (28-oct-2026): hasta hoy su TSS iba por
    // pulso como «otro deporte» y no contaba en el PMC de natación. La base
    // ya lo leía así (`private.disciplina_de_deporte`).
    case "OpenWaterSwim":
      return "natacion";
    default:
      return null;
  }
}

/** Los `sport_type` que son una sesión de fuerza (gimnasio). */
export const DEPORTES_DE_FUERZA: readonly string[] = ["WeightTraining", "Crossfit"];

/** ¿Es una sesión de fuerza (gimnasio)? */
export function esDeporteDeFuerza(sport: string | null | undefined): boolean {
  return sport != null && DEPORTES_DE_FUERZA.includes(sport);
}

/** Etiqueta humana del `sport_type` (fallback). */
export function sportLabel(sport: string | null | undefined): string {
  if (!sport) return "Actividad";
  const map: Record<string, string> = {
    Run: "Carrera",
    TrailRun: "Trail",
    VirtualRun: "Carrera virtual",
    Ride: "Bici",
    VirtualRide: "Bici indoor",
    GravelRide: "Gravel",
    MountainBikeRide: "MTB",
    EBikeRide: "E-bike",
    EMountainBikeRide: "E-MTB",
    Swim: "Natación",
    OpenWaterSwim: "Aguas abiertas",
    Walk: "Caminar",
    Hike: "Senderismo",
    WeightTraining: "Fuerza",
    Workout: "Entreno",
    Yoga: "Yoga",
    Transition: "Transición",
  };
  return map[sport] ?? sport;
}
