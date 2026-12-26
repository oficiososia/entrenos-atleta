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
  getAthleteZones,
  getUmbralesVigentes,
  rangosDeZonaPorDeporte,
  umbralesEnPantalla,
} from "./zones-queries";

/** Las seis tablas que hacen falta para los umbrales, y sus zonas. */
const SEIS_TABLAS = [
  "athlete_discipline_levels",
  "athlete_physiology",
  "athlete_thresholds",
  "athlete_zone_overrides",
  "level_thresholds",
  "zone_definitions",
];

/**
 * Seed real de `zone_definitions`: desde el 21-oct-2026 las zonas de Cejuela,
 * distintas por deporte (`entrenos-online/supabase/migrations/20261021120000_zonas_cejuela_por_deporte.sql`).
 * discipline_id: 1 natación · 2 bici · 3 carrera.
 */
const NOMBRES = [
  "Aeróbico extensivo",
  "Umbral aeróbico",
  "Entre umbrales",
  "Umbral anaeróbico",
  "Supraumbral",
  "VO2max",
  "Capacidad láctica",
  "Potencia láctica",
] as const;
const BORDES: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[0.6, 0.82], [0.82, 0.85], [0.85, 0.98], [0.98, 1.02], [1.02, 1.22], [1.22, 1.28], [1.28, 1.38], [1.38, 1.6]],
  2: [[0.6, 0.73], [0.73, 0.78], [0.78, 0.98], [0.98, 1.02], [1.02, 1.23], [1.23, 1.29], [1.29, 1.5], [1.5, 2.0]],
  3: [[0.6, 0.86], [0.86, 0.9], [0.9, 0.98], [0.98, 1.02], [1.02, 1.11], [1.11, 1.16], [1.16, 1.3], [1.3, 1.6]],
};

const DEFINITIONS: ZoneDefRow[] = [1, 2, 3].flatMap((discipline_id) =>
  BORDES[discipline_id]!.map(([pct_low, pct_high], i) => ({
    discipline_id,
    zone_code: `Z${i + 1}`,
    label: NOMBRES[i],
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
  it("f9c8…: carrera 3:20/km del nivel, natación 70 propia; la bici, sin FTP en W, es el W/kg del nivel × su peso", async () => {
    const out = await getAthleteZones(fakeClient(), "f9c8", {
      ftpWattsEspejo: null,
      bodyWeightKg: 72.5,
    });
    const [nado, bici, carrera] = out!;

    expect(nado).toMatchObject({ thresholdPaceSeconds: 70, thresholdSource: "athlete" });
    expect(bici).toMatchObject({
      thresholdCyclingDecimal: 5.2,
      thresholdSource: "level",
      // Del nivel no hay FTP propio: los vatios son el W/kg del nivel × su peso.
      thresholdCyclingWatts: 377,
    });
    expect(carrera).toMatchObject({ thresholdPaceSeconds: 200, thresholdSource: "level" });
    // Z4 de carrera = 0,98-1,02 de la velocidad de umbral (antes 0,94-1,05 → 3:10–3:33).
    expect(formatZoneRange(carrera.zones[3], "carrera")).toBe("3:16–3:24 /km");
  });

  it("la bici va en vatios (decisión del 21-oct): con FTP 283 W y sin peso hay zonas en W; el FTP en W manda sobre el nivel", async () => {
    const out = await getAthleteZones(fakeClient(), "f9c8", {
      ftpWattsEspejo: 283,
      bodyWeightKg: null,
    });
    const bici = out!.find((d) => d.disciplineKind === "ciclismo")!;
    expect(bici.thresholdCyclingWatts).toBe(283);
    expect(bici.zones).toHaveLength(8);
    // Z4 de bici = 0,98-1,02 del FTP (antes 0,94-1,05 → 266–297 W).
    expect(formatZoneRange(bici.zones[3], "ciclismo")).toBe("277–289 W");
    expect(bici.wkgZones).toEqual([]);
  });

  it("devuelve EXACTAMENTE la cascada del entrenador", async () => {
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
    expect(out).toEqual(delEntrenador);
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

describe("umbralesEnPantalla", () => {
  it("cada disciplina en su moneda, sin cruzarlas (la bici en vatios)", () => {
    const zonas = resolveAthleteZones({
      thresholds: [],
      levels: [
        { discipline_id: 1, level_id: 8 },
        { discipline_id: 2, level_id: 8 },
        { discipline_id: 3, level_id: 8 },
      ],
      levelThresholds: TABLAS.level_thresholds as never,
      definitions: DEFINITIONS,
      overrides: [],
      ftpWatts: null,
      bodyWeightKg: 72.5,
    });
    expect(umbralesEnPantalla(zonas)).toEqual({
      cssSwimSPer100m: 75,
      thresholdPaceSPerKm: 200,
      ftpWatts: 377,
    });
  });
});

describe("getUmbralesVigentes — lo que usan perfil, actividad y analítica", () => {
  it("FTP, ritmo y CSS de la cascada; la FC, la suya. El FTP en W de physiology ES el FTP", async () => {
    const v = await getUmbralesVigentes(fakeClient(), "f9c8", 72.5);
    expect(v).toEqual({
      ftpWatts: 193,
      thresholdHr: 168,
      maxHr: 190,
      thresholdPaceSPerKm: 200,
      cssSwimSPer100m: 70,
    });
  });

  it("las seis lecturas salen A LA VEZ: ninguna espera a la de physiology", async () => {
    for (const leer of [getUmbralesVigentes, rangosDeZonaPorDeporte]) {
      const cliente = fakeClient();
      const from = vi.spyOn(cliente, "from");
      const pendiente = leer(cliente, "f9c8", 72.5);
      // Aún no ha contestado ninguna: lo pedido hasta aquí no depende de nada leído.
      expect(from.mock.calls.map(([t]) => String(t)).sort()).toEqual(SEIS_TABLAS);
      await pendiente;
      expect(from).toHaveBeenCalledTimes(6);
    }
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
