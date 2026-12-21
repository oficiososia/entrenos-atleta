/**
 * zonas-del-zwo.ts — Lo poco que el `.zwo` del entrenador (`lib/workouts/zwo.ts`,
 * espejo adaptado) necesita y que allí vive en `lib/export/trainingpeaks.ts` y
 * `lib/workouts/trainingpeaks-format.ts`, módulos que este repo no tiene.
 *
 * NO es una tabla de zonas propia: `DEFAULT_ZONE_DEFINITIONS` se construye de
 * `ZONAS_POR_DEPORTE` (`lib/zones.ts`) exactamente igual que allí. Y
 * `definicionesDelAtleta` hace lo mismo con las zonas YA resueltas del atleta
 * (la cascada de `lib/athlete/zones-cascade.ts`), para que el `.zwo` que se
 * baja él lleve SUS porcentajes si su entrenador le retocó alguna zona.
 */
import { type DisciplineKind, type ZoneRange, ZONAS_POR_DEPORTE } from "@/lib/zones";

export type DisciplineCode = "natacion" | "ciclismo" | "carrera";

export interface ZoneDefinition {
  /** "Z1".."Z8". */
  zoneCode: string;
  /** Fracción baja del umbral (ej. 0.94). */
  pctLow: number;
  /** Fracción alta del umbral (ej. 1.05). */
  pctHigh: number;
}

/** Mapa de zonas por disciplina: kind → (zone_code → ZoneDefinition). */
export type ZoneDefinitionsByDiscipline = Map<DisciplineKind, Map<string, ZoneDefinition>>;

/** Las zonas estándar Z1-Z8 de cada deporte, como fracción del umbral. */
export const DEFAULT_ZONE_DEFINITIONS: ZoneDefinitionsByDiscipline = new Map(
  (Object.keys(ZONAS_POR_DEPORTE) as DisciplineKind[]).map((kind) => [
    kind,
    new Map(
      ZONAS_POR_DEPORTE[kind].map((z) => [
        z.zone_code,
        { zoneCode: z.zone_code, pctLow: z.pct_low, pctHigh: z.pct_high },
      ]),
    ),
  ]),
);

/**
 * Las zonas de bici del atleta (en vatios, `unit: "W"`) pasadas a fracción de
 * SU FTP, encima de las estándar: una zona retocada manda, las demás quedan.
 * Sin FTP o sin zonas en vatios, las estándar tal cual.
 */
export function definicionesDelAtleta(
  zonasBici: readonly ZoneRange[],
  ftpWatts: number | null,
): ZoneDefinitionsByDiscipline {
  if (!ftpWatts || ftpWatts <= 0) return DEFAULT_ZONE_DEFINITIONS;
  const bici = new Map(DEFAULT_ZONE_DEFINITIONS.get("ciclismo"));
  for (const z of zonasBici) {
    if (z.unit !== "W" || !(z.low > 0) || !(z.high > 0)) continue;
    bici.set(z.zoneCode, { zoneCode: z.zoneCode, pctLow: z.low / ftpWatts, pctHigh: z.high / ftpWatts });
  }
  const out: ZoneDefinitionsByDiscipline = new Map(DEFAULT_ZONE_DEFINITIONS);
  out.set("ciclismo", bici);
  return out;
}
