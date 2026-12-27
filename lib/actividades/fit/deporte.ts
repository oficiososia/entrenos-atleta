/**
 * El deporte de un .FIT (`sport` y `sub_sport` del mensaje de sesión, ya con
 * nombre por `fit-file-parser`) → el `sport_type` del vocabulario común de
 * Nexo (`Run`, `Ride`, `Swim`…; `lib/actividades/discipline.ts`), el mismo que
 * llega de intervals.icu. Puro.
 */
export function tipoDeDeporteDelFit(sport: string | null | undefined, subSport: string | null | undefined): string {
  const sub = subSport ?? "";
  switch (sport) {
    case "running":
      if (sub === "trail") return "TrailRun";
      if (sub === "virtual_activity" || sub === "treadmill" || sub === "indoor_running") return "VirtualRun";
      return "Run";
    case "cycling":
      if (sub === "indoor_cycling" || sub === "virtual_activity" || sub === "spin") return "VirtualRide";
      if (sub === "mountain" || sub === "downhill" || sub === "cyclocross") return "MountainBikeRide";
      if (sub === "gravel_cycling") return "GravelRide";
      if (sub === "e_bike_mountain") return "EMountainBikeRide";
      if (sub === "e_bike_fitness") return "EBikeRide";
      return "Ride";
    case "e_biking":
      return "EBikeRide";
    case "swimming":
      return sub === "open_water" ? "OpenWaterSwim" : "Swim";
    case "walking":
      return "Walk";
    case "hiking":
      return "Hike";
    case "rowing":
      return "Rowing";
    case "training":
      if (sub === "strength_training") return "WeightTraining";
      if (sub === "yoga") return "Yoga";
      return "Workout";
    case "fitness_equipment":
      if (sub === "indoor_rowing") return "Rowing";
      if (sub === "treadmill") return "VirtualRun";
      if (sub === "indoor_cycling") return "VirtualRide";
      return "Workout";
    default:
      return "Workout";
  }
}

/** ¿Es la transición de un multideporte (T1, T2)? */
export function esTransicionDelFit(sport: unknown): boolean {
  return sport === "transition";
}
