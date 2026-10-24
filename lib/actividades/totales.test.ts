import { describe, it, expect } from "vitest";

import {
  disciplineShowsElevation,
  formatTotalCount,
  formatTotalDistance,
  formatTotalDuration,
  formatTotalElevation,
  totalesDesdeActividades,
  type ActividadParaTotales,
} from "./totales";

/**
 * Los totales salen de las ACTIVIDADES del atleta (ya fundidas). Lo que se
 * protege aquí:
 *  1. Los tres periodos: 4 semanas con hoy incluido, el año natural y todo.
 *  2. La honestidad: métrica que ninguna actividad trae = `null` = «—». Nunca
 *     un 0 falso; y nada de filas de disciplinas que no practica.
 *  3. El orden del triatlón y que lo futuro no cuente.
 */

const act = (over: Partial<ActividadParaTotales>): ActividadParaTotales => ({
  sport_type: "Ride",
  start_date_local: "2026-10-20T08:00:00",
  distance_m: 40000,
  moving_time_s: 3600,
  total_elevation_gain: 300,
  ...over,
});

const HOY = "2026-10-24";

describe("totalesDesdeActividades", () => {
  it("reparte cada actividad en sus periodos: 4 semanas (hoy incluido), este año y siempre", () => {
    const t = totalesDesdeActividades(
      [
        act({ start_date_local: "2026-10-24T07:00:00" }), // hoy
        act({ start_date_local: "2026-09-27T07:00:00" }), // justo dentro de los 28 días
        act({ start_date_local: "2026-09-26T07:00:00" }), // justo fuera
        act({ start_date_local: "2025-12-31T07:00:00" }), // año pasado
      ],
      HOY,
    )!;
    const bici = t.disciplines[0];
    expect(bici.discipline).toBe("ciclismo");
    expect(bici.recent.count).toBe(2);
    expect(bici.ytd.count).toBe(3);
    expect(bici.all.count).toBe(4);
    expect(bici.all.distanceM).toBe(160000);
    expect(bici.recent.movingTimeS).toBe(7200);
    expect(t.desde).toBe("2025-12-31");
  });

  it("respeta el orden triatlón y omite la disciplina que no practica", () => {
    const t = totalesDesdeActividades(
      [act({ sport_type: "Run" }), act({ sport_type: "Swim" })],
      HOY,
    )!;
    expect(t.disciplines.map((d) => d.discipline)).toEqual(["natacion", "carrera"]);
  });

  it("métrica que ninguna actividad trae → null (no 0); un periodo sin actividades → 0 actividades", () => {
    const t = totalesDesdeActividades(
      [act({ start_date_local: "2025-06-01T07:00:00", distance_m: null, total_elevation_gain: null })],
      HOY,
    )!;
    const bici = t.disciplines[0];
    expect(bici.all.distanceM).toBeNull();
    expect(bici.all.elevationGainM).toBeNull();
    expect(bici.all.movingTimeS).toBe(3600);
    expect(bici.recent).toEqual({ count: 0, distanceM: null, movingTimeS: null, elevationGainM: null });
  });

  it("lo posterior a hoy y lo que no es nado, bici o carrera no cuentan", () => {
    expect(
      totalesDesdeActividades(
        [act({ start_date_local: "2026-10-25T07:00:00" }), act({ sport_type: "WeightTraining" })],
        HOY,
      ),
    ).toBeNull();
  });

  it("sin actividades → null (la sección se degrada, no pinta ceros)", () => {
    expect(totalesDesdeActividades([], HOY)).toBeNull();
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

  it("el 0 real sí se muestra", () => {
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
