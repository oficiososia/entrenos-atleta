import { describe, expect, it } from "vitest";

import { compactarStreamsIcu, intervalosComoVueltas } from "./detalle";

/**
 * El detalle de intervals.icu: sus streams e intervalos → la forma común
 * (`lib/actividades/streams.ts`, las vueltas). La traída de la actividad
 * entera vive en entrenos-online (`lib/intervals/activities.ts`, con su test).
 */

describe("el detalle: streams y vueltas en la forma común", () => {
  it("streams [{type, data}] → compactados a 1 s", () => {
    const c = compactarStreamsIcu([
      { type: "time", data: [0, 1, 2, 3] },
      { type: "watts", data: [100, 200, null, 300] },
      { type: "heartrate", data: [120, 121] }, // longitud distinta: se ignora
    ])!;
    expect(c.bucket_s).toBe(1);
    expect(c.sampled_at_s).toEqual([0, 1, 2, 3]);
    expect(c.watts?.slice(0, 2)).toEqual([100, 200]);
    expect(Number.isNaN(c.watts![2])).toBe(true);
    expect(c.heartrate).toBeUndefined();
  });

  it("sus intervalos → vueltas con lap_index, distance y moving_time", () => {
    const v = intervalosComoVueltas([
      { label: "4x8' Z4", distance: 5000, moving_time: 480, average_watts: 240, type: "WORK", zone: 4 },
      { distance: 1000, moving_time: 240, type: "RECOVERY" },
    ]);
    expect(v[0]).toMatchObject({ lap_index: 1, name: "4x8' Z4", distance: 5000, moving_time: 480, average_watts: 240, tipo_intervals: "WORK", zona_intervals: 4 });
    expect(v[1]).toMatchObject({ lap_index: 2, name: "Intervalo 2" });
  });
});
