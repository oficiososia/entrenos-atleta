import { describe, it, expect } from "vitest";

import {
  disciplineShowsElevation,
  formatTotalCount,
  formatTotalDistance,
  formatTotalDuration,
  formatTotalElevation,
  parseAthleteTotals,
} from "./stats";

/**
 * Tests de las funciones puras de `GET /athletes/{id}/stats`.
 *
 * Lo que se protege aquí:
 *  1. El mapeo Strava → disciplinas internas (swim/ride/run → natación/…).
 *  2. La honestidad: campo ausente = `null` = "—" en la UI. NUNCA un 0 falso.
 *  3. Que las disciplinas que el atleta no practica no ensucien la sección.
 */

/** Recorte fiel de un payload real de Strava (nadador + ciclista, no corre). */
const PAYLOAD = {
  biggest_ride_distance: 175454.0,
  biggest_climb_elevation_gain: 1882.0,
  recent_swim_totals: {
    count: 4,
    distance: 9000,
    moving_time: 10800,
    elapsed_time: 11400,
    elevation_gain: 0,
    achievement_count: 0,
  },
  recent_ride_totals: {
    count: 4,
    distance: 76166.7,
    moving_time: 13229,
    elapsed_time: 18754,
    elevation_gain: 1094.5,
    achievement_count: 25,
  },
  recent_run_totals: {
    count: 0,
    distance: 0,
    moving_time: 0,
    elapsed_time: 0,
    elevation_gain: 0,
    achievement_count: 0,
  },
  ytd_swim_totals: { count: 52, distance: 130000, moving_time: 156000 },
  ytd_ride_totals: {
    count: 57,
    distance: 1489876,
    moving_time: 233680,
    elapsed_time: 295563,
    elevation_gain: 24076,
  },
  ytd_run_totals: { count: 0, distance: 0, moving_time: 0, elevation_gain: 0 },
  all_swim_totals: { count: 300, distance: 750000, moving_time: 900000 },
  all_ride_totals: {
    count: 744,
    distance: 21556474,
    moving_time: 3450770,
    elapsed_time: 4396717,
    elevation_gain: 339020,
  },
  all_run_totals: { count: 0, distance: 0, moving_time: 0, elevation_gain: 0 },
};

describe("parseAthleteTotals", () => {
  it("mapea swim/ride a natación/ciclismo y descarta la disciplina sin actividad", () => {
    const totals = parseAthleteTotals(PAYLOAD);
    expect(totals).not.toBeNull();
    expect(totals!.disciplines.map((d) => d.discipline)).toEqual([
      "natacion",
      "ciclismo",
    ]);
  });

  it("respeta el orden triatlón (natación → ciclismo → carrera)", () => {
    const totals = parseAthleteTotals({
      ...PAYLOAD,
      all_run_totals: { count: 10, distance: 100000, moving_time: 36000 },
    });
    expect(totals!.disciplines.map((d) => d.discipline)).toEqual([
      "natacion",
      "ciclismo",
      "carrera",
    ]);
  });

  it("lee los tres periodos con sus unidades crudas (m y s)", () => {
    const ride = parseAthleteTotals(PAYLOAD)!.disciplines.find(
      (d) => d.discipline === "ciclismo",
    )!;
    expect(ride.recent).toEqual({
      count: 4,
      distanceM: 76166.7,
      movingTimeS: 13229,
      elevationGainM: 1094.5,
    });
    expect(ride.ytd.count).toBe(57);
    expect(ride.all.distanceM).toBe(21556474);
  });

  it("campo que Strava no manda → null (no 0)", () => {
    const swim = parseAthleteTotals(PAYLOAD)!.disciplines.find(
      (d) => d.discipline === "natacion",
    )!;
    // `ytd_swim_totals` no trae elevation_gain en el payload
    expect(swim.ytd.elevationGainM).toBeNull();
    // pero el 0 explícito de `recent_swim_totals` sí se conserva
    expect(swim.recent.elevationGainM).toBe(0);
  });

  it("bloque de periodo ausente por completo → todo null", () => {
    const sinAll: Record<string, unknown> = { ...PAYLOAD };
    delete sinAll.all_swim_totals;
    const swim = parseAthleteTotals(sinAll)!.disciplines.find(
      (d) => d.discipline === "natacion",
    )!;
    expect(swim.all).toEqual({
      count: null,
      distanceM: null,
      movingTimeS: null,
      elevationGainM: null,
    });
  });

  it("ignora valores basura (string, NaN, negativos)", () => {
    const totals = parseAthleteTotals({
      all_run_totals: {
        count: "12",
        distance: Number.NaN,
        moving_time: -5,
        elevation_gain: 300,
      },
      all_ride_totals: { count: 1, distance: 1000, moving_time: 100 },
    })!;
    const run = totals.disciplines.find((d) => d.discipline === "carrera");
    // sin count/distance/moving_time válidos no hay actividad que enseñar
    expect(run).toBeUndefined();
  });

  it("devuelve null si el atleta no tiene NADA (todo a cero)", () => {
    expect(
      parseAthleteTotals({
        all_swim_totals: { count: 0, distance: 0, moving_time: 0 },
        all_ride_totals: { count: 0, distance: 0, moving_time: 0 },
        all_run_totals: { count: 0, distance: 0, moving_time: 0 },
      }),
    ).toBeNull();
  });

  it("devuelve null ante payload no-objeto", () => {
    expect(parseAthleteTotals(null)).toBeNull();
    expect(parseAthleteTotals(undefined)).toBeNull();
    expect(parseAthleteTotals("boom")).toBeNull();
    expect(parseAthleteTotals([])).toBeNull();
  });

  it("recoge los récords sueltos (ruta más larga, mayor subida)", () => {
    const totals = parseAthleteTotals(PAYLOAD)!;
    expect(totals.biggestRideDistanceM).toBe(175454);
    expect(totals.biggestClimbElevationM).toBe(1882);
  });

  it("récords ausentes → null", () => {
    const totals = parseAthleteTotals({
      all_ride_totals: { count: 1, distance: 1000, moving_time: 100 },
    })!;
    expect(totals.biggestRideDistanceM).toBeNull();
    expect(totals.biggestClimbElevationM).toBeNull();
  });
});

describe("disciplineShowsElevation", () => {
  it("la natación no acumula desnivel", () => {
    expect(disciplineShowsElevation("natacion")).toBe(false);
    expect(disciplineShowsElevation("ciclismo")).toBe(true);
    expect(disciplineShowsElevation("carrera")).toBe(true);
  });
});

describe("formatTotalDistance", () => {
  it("bajo 1 km lo da en metros", () => {
    expect(formatTotalDistance(950)).toBe("950 m");
  });

  it("hasta 100 km, un decimal", () => {
    expect(formatTotalDistance(12500)).toBe("12,5 km");
    expect(formatTotalDistance(76166.7)).toBe("76,2 km");
  });

  it("a partir de 100 km, km enteros", () => {
    expect(formatTotalDistance(1489876)).toBe("1490 km");
    expect(formatTotalDistance(21556474)).toBe("21.556 km");
  });

  it("agrupa miles a la española: 4 cifras van sin punto, 5 con punto", () => {
    // Convención RAE (minimumGroupingDigits=2 en es-ES): "1490" pero "21.556".
    expect(formatTotalDistance(1490_000)).toBe("1490 km");
    expect(formatTotalDistance(21_556_000)).toBe("21.556 km");
  });

  it("null/undefined → guion, nunca 0", () => {
    expect(formatTotalDistance(null)).toBe("—");
    expect(formatTotalDistance(undefined)).toBe("—");
    expect(formatTotalDistance(Number.NaN)).toBe("—");
  });

  it("el 0 real de Strava sí se muestra", () => {
    expect(formatTotalDistance(0)).toBe("0 m");
  });
});

describe("formatTotalDuration", () => {
  it("menos de una hora, en minutos", () => {
    expect(formatTotalDuration(1800)).toBe("30 min");
    expect(formatTotalDuration(0)).toBe("0 min");
  });

  it("horas y minutos", () => {
    expect(formatTotalDuration(13229)).toBe("3 h 40 min");
  });

  it("a partir de 100 h, solo horas", () => {
    expect(formatTotalDuration(3450770)).toBe("958 h");
    expect(formatTotalDuration(9000000)).toBe("2500 h");
    expect(formatTotalDuration(90000000)).toBe("25.000 h");
  });

  it("null → guion", () => {
    expect(formatTotalDuration(null)).toBe("—");
    expect(formatTotalDuration(undefined)).toBe("—");
  });
});

describe("formatTotalElevation / formatTotalCount", () => {
  it("desnivel redondeado", () => {
    expect(formatTotalElevation(1094.5)).toBe("1095 m");
    expect(formatTotalElevation(339020)).toBe("339.020 m");
    expect(formatTotalElevation(0)).toBe("0 m");
    expect(formatTotalElevation(null)).toBe("—");
  });

  it("nº de actividades", () => {
    expect(formatTotalCount(744)).toBe("744");
    expect(formatTotalCount(12345)).toBe("12.345");
    expect(formatTotalCount(0)).toBe("0");
    expect(formatTotalCount(null)).toBe("—");
  });
});
