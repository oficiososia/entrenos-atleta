import { describe, it, expect } from "vitest";

import { lapsToLengths } from "./swim";

describe("lapsToLengths sin pool_length", () => {
  it("devuelve [] cuando pool_length es null", () => {
    const laps = [
      { lap_index: 1, distance: 500, moving_time: 480, total_strokes: 300 },
    ];
    expect(lapsToLengths(laps, null)).toEqual([]);
  });
});
