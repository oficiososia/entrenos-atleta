/**
 * Las zonas del atleta salen de LA MISMA cascada que ve su entrenador
 * (`zones-cascade.ts`, copia literal), no de `athlete_physiology`.
 *
 * El caso que lo motivó, con los datos reales de f9c8… (2026-10-11): umbral
 * del entrenador solo en natación (70 s/100 m), nivel N8 en las tres, y en
 * physiology 193 W y 3:40/km que escribió el atleta. El entrenador le
 * prescribía la bici a 5,20 W/kg y la carrera a 3:20/km; esta app le
 * enseñaba 193 W y 3:40. Ahora las dos enseñan lo mismo.
 */

import { describe, expect, it, vi } from "vitest";

import { formatZoneRange } from "@/lib/zones";
import { resolveAthleteZones, type ZoneDefRow } from "./zones-cascade";
import {
  conVatios,
  getAthleteZones,
  getUmbralesVigentes,
  umbralesEnPantalla,
} from "./zones-queries";

/** Seed real de `zone_definitions`: mismos % para las 3 disciplinas. */
const PCTS = [
  ["Z1", "Recuperación", 0.6, 0.75],
  ["Z2", "Aeróbico base", 0.75, 0.85],
  ["Z3", "Tempo", 0.85, 0.94],
  ["Z4", "Umbral", 0.94, 1.05],
  ["Z5", "Sobre-umbral", 1.05, 1.12],
  ["Z6", "VO2max", 1.12, 1.2],
  ["Z7", "Anaeróbico", 1.2, 1.35],
  ["Z8", "Neuromuscular", 1.35, 1.6],
] as const;

const DEFINITIONS: ZoneDefRow[] = [1, 2, 3].flatMap((discipline_id) =>
  PCTS.map(([zone_code, label, pct_low, pct_high], i) => ({
    discipline_id,
    zone_code,
    label,
    pct_low,
    pct_high,
    order_index: i + 1,
  })),
);

/** Lo que hay en la base para f9c8… */
const TABLAS: Record<string, unknown[]> = {
  athlete_thresholds: [
    {
      discipline_id: 1,
      threshold_pace_seconds: 70,
      threshold_cycling_decimal: null,
      updated_at: "2026-05-29T16:36:05.803+00:00",
    },
  ],
  athlete_discipline_levels: [
    { discipline_id: 1, level_id: 8 },
    { discipline_id: 2, level_id: 8 },
    { discipline_id: 3, level_id: 8 },
  ],
  level_thresholds: [
    { discipline_id: 1, level_id: 8, z4_pace_seconds: 75, z4_cycling_decimal: null },
    { discipline_id: 2, level_id: 8, z4_pace_seconds: null, z4_cycling_decimal: 5.2 },
    { discipline_id: 3, level_id: 8, z4_pace_seconds: 200, z4_cycling_decimal: null },
  ],
  zone_definitions: DEFINITIONS,
  athlete_zone_overrides: [],
  // Lo que escribió el atleta el 29-ago (193 W, 3:40) y su FC.
  athlete_physiology: [
    { ftp_watts: 193, threshold_hr: 168, max_hr: 190, threshold_pace_s_per_km: 220 },
  ],
};

type QueryResult = { data: unknown[] | null; error: { message: string } | null };

function fakeQuery(result: QueryResult) {
  const builder = {
    select: () => builder,
    eq: () => builder,
    order: () => builder,
    maybeSingle: async () => ({ data: result.data?.[0] ?? null, error: result.error }),
    then: (onOk: (v: QueryResult) => unknown, onErr?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(onOk, onErr),
  };
  return builder;
}

function fakeClient(fallaEn?: string) {
  return {
    from(table: string) {
      if (!(table in TABLAS)) throw new Error(`tabla inesperada: ${table}`);
      if (table === fallaEn) {
        return fakeQuery({ data: null, error: { message: "timeout" } });
      }
      return fakeQuery({ data: TABLAS[table], error: null });
    },
  } as unknown as Parameters<typeof getAthleteZones>[0];
}

describe("getAthleteZones — el atleta ve lo que le prescribe su entrenador", () => {
  it("f9c8…: bici 5,20 W/kg y carrera 3:20/km del nivel, natación 70 propia — y NO los 193 W de physiology", async () => {
    const out = await getAthleteZones(fakeClient(), "f9c8", {
      ftpWattsEspejo: 193,
      bodyWeightKg: 72.5,
    });
    const [nado, bici, carrera] = out!;

    expect(nado).toMatchObject({ thresholdPaceSeconds: 70, thresholdSource: "athlete" });
    expect(bici).toMatchObject({
      thresholdCyclingDecimal: 5.2,
      thresholdSource: "level",
      // Del nivel no hay FTP propio: los vatios son el W/kg del nivel × su peso.
      thresholdWatts: 377,
    });
    expect(carrera).toMatchObject({ thresholdPaceSeconds: 200, thresholdSource: "level" });
    expect(formatZoneRange(carrera.zones[3], "carrera")).toBe("3:10–3:33 /km");
  });

  it("devuelve EXACTAMENTE la cascada del entrenador (más los vatios)", async () => {
    const out = await getAthleteZones(fakeClient(), "f9c8", {
      ftpWattsEspejo: null,
      bodyWeightKg: null,
    });
    const delEntrenador = resolveAthleteZones({
      thresholds: TABLAS.athlete_thresholds as never,
      levels: TABLAS.athlete_discipline_levels as never,
      levelThresholds: TABLAS.level_thresholds as never,
      definitions: DEFINITIONS,
      overrides: [],
    });
    expect(
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      out!.map(({ thresholdWatts, wattZones, ...resto }) => resto),
    ).toEqual(delEntrenador);
  });

  it("si CUALQUIER lectura falla devuelve null — no una tabla vacía que parezca «no tienes zonas»", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      for (const tabla of [
        "athlete_thresholds",
        "athlete_discipline_levels",
        "level_thresholds",
        "zone_definitions",
        "athlete_zone_overrides",
      ]) {
        const out = await getAthleteZones(fakeClient(tabla), "f9c8", {
          ftpWattsEspejo: null,
          bodyWeightKg: null,
        });
        expect(out).toBeNull();
      }
    } finally {
      spy.mockRestore();
    }
  });
});

describe("conVatios — lo único propio de esta app", () => {
  const cascada = (cyclingDecimal: number, source: "athlete" | "level") =>
    resolveAthleteZones({
      thresholds:
        source === "athlete"
          ? [
              {
                discipline_id: 2,
                threshold_pace_seconds: null,
                threshold_cycling_decimal: cyclingDecimal,
                updated_at: "2026-10-01T00:00:00Z",
              },
            ]
          : [],
      levels: [{ discipline_id: 2, level_id: 8 }],
      levelThresholds: [
        { discipline_id: 2, level_id: 8, z4_pace_seconds: null, z4_cycling_decimal: cyclingDecimal },
      ],
      definitions: DEFINITIONS.filter((d) => d.discipline_id === 2),
      overrides: [],
    });

  it("umbral propio: los vatios son los del espejo (los del TSS), aunque no sean W/kg × peso", () => {
    const [bici] = conVatios(cascada(3.5, "athlete"), DEFINITIONS, {
      ftpWattsEspejo: 250,
      bodyWeightKg: 70,
    });
    expect(bici.thresholdWatts).toBe(250);
    expect(bici.wattZones[3].low).toBe(235);
  });

  it("umbral del nivel: el espejo NO cuenta (no es suyo); W/kg × peso", () => {
    const [bici] = conVatios(cascada(3, "level"), DEFINITIONS, {
      ftpWattsEspejo: 193,
      bodyWeightKg: 70,
    });
    expect(bici.thresholdWatts).toBe(210);
  });

  it("sin peso y sin umbral propio: sin vatios, pero las zonas en W/kg siguen", () => {
    const [bici] = conVatios(cascada(3, "level"), DEFINITIONS, {
      ftpWattsEspejo: null,
      bodyWeightKg: null,
    });
    expect(bici.thresholdWatts).toBeNull();
    expect(bici.wattZones).toEqual([]);
    expect(bici.zones).toHaveLength(8);
  });

  it("umbralesEnPantalla: cada disciplina en su moneda, sin cruzarlas", () => {
    const zonas = conVatios(
      resolveAthleteZones({
        thresholds: [],
        levels: [
          { discipline_id: 1, level_id: 8 },
          { discipline_id: 2, level_id: 8 },
          { discipline_id: 3, level_id: 8 },
        ],
        levelThresholds: TABLAS.level_thresholds as never,
        definitions: DEFINITIONS,
        overrides: [],
      }),
      DEFINITIONS,
      { ftpWattsEspejo: null, bodyWeightKg: 72.5 },
    );
    expect(umbralesEnPantalla(zonas)).toEqual({
      cssSwimSPer100m: 75,
      thresholdPaceSPerKm: 200,
      ftpWatts: 377,
    });
  });
});

describe("getUmbralesVigentes — lo que usan perfil, actividad y analítica", () => {
  it("FTP, ritmo y CSS de la cascada (los de su entrenador); la FC, la suya", async () => {
    const v = await getUmbralesVigentes(fakeClient(), "f9c8", 72.5);
    expect(v).toEqual({
      ftpWatts: 377,
      thresholdHr: 168,
      maxHr: 190,
      thresholdPaceSPerKm: 200,
      cssSwimSPer100m: 70,
    });
  });

  it("si una lectura falla, null (no unos umbrales a medias)", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await getUmbralesVigentes(fakeClient("athlete_physiology"), "f9c8", 72.5)).toBeNull();
      expect(await getUmbralesVigentes(fakeClient("athlete_thresholds"), "f9c8", 72.5)).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });
});
