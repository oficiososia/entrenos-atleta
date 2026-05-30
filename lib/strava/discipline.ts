import type { DisciplineCode } from "@/lib/workouts/stringify";

/** Metadatos visuales por disciplina interna. */
export const DISCIPLINE_META: Record<
  DisciplineCode,
  { label: string; emoji: string; bg: string; fg: string; ring: string }
> = {
  natacion: {
    label: "Natación",
    emoji: "🏊",
    bg: "bg-sky-100",
    fg: "text-sky-800",
    ring: "ring-sky-300",
  },
  ciclismo: {
    label: "Ciclismo",
    emoji: "🚴",
    bg: "bg-orange-100",
    fg: "text-orange-800",
    ring: "ring-orange-300",
  },
  carrera: {
    label: "Carrera",
    emoji: "🏃",
    bg: "bg-emerald-100",
    fg: "text-emerald-800",
    ring: "ring-emerald-300",
  },
};

/** Mapea sport_type de Strava a la disciplina interna. */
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
      return "natacion";
    default:
      return null;
  }
}

/** Etiqueta humana del sport_type de Strava (fallback). */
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
    Walk: "Caminar",
    Hike: "Senderismo",
    WeightTraining: "Fuerza",
    Workout: "Entreno",
    Yoga: "Yoga",
  };
  return map[sport] ?? sport;
}
