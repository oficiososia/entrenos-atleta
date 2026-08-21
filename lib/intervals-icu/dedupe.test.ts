import { describe, expect, it } from "vitest";

import {
  emparejarConStrava,
  familiaDeporte,
  pareceLaMisma,
  type IcuCandidata,
  type StravaCandidata,
} from "./dedupe";

const icu = (over: Partial<IcuCandidata> = {}): IcuCandidata => ({
  id: "i1",
  source: null,
  externalId: null,
  startLocal: "2026-08-20T07:00:00",
  movingTimeS: 3600,
  type: "Ride",
  ...over,
});

const strava = (over: Partial<StravaCandidata> = {}): StravaCandidata => ({
  id: 999,
  startLocal: "2026-08-20T07:00:00",
  movingTimeS: 3600,
  type: "Ride",
  ...over,
});

describe("familiaDeporte", () => {
  it("reduce las variantes de cada plataforma a la familia", () => {
    expect(familiaDeporte("VirtualRide")).toBe("ride");
    expect(familiaDeporte("Ride")).toBe("ride");
    expect(familiaDeporte("OpenWaterSwim")).toBe("swim");
    expect(familiaDeporte("TrailRun")).toBe("run");
  });

  it("lo que no conoce lo deja pasar en minúsculas, sin inventar", () => {
    expect(familiaDeporte("Rowing")).toBe("rowing");
    expect(familiaDeporte(null)).toBeNull();
  });
});

describe("pareceLaMisma", () => {
  it("misma hora, mismo deporte, misma duración → la misma", () => {
    expect(pareceLaMisma(icu(), strava())).toBe(true);
  });

  it("tolera el desfase típico entre plataformas (10 min)", () => {
    expect(pareceLaMisma(icu(), strava({ startLocal: "2026-08-20T07:10:00" }))).toBe(true);
  });

  it("pero no dos entrenos distintos del mismo día", () => {
    expect(pareceLaMisma(icu(), strava({ startLocal: "2026-08-20T19:00:00" }))).toBe(false);
  });

  it("deportes distintos a la misma hora NO son la misma", () => {
    expect(pareceLaMisma(icu({ type: "Swim" }), strava({ type: "Ride" }))).toBe(false);
  });

  it("si una no dice deporte, la hora manda (no se descarta por callar)", () => {
    expect(pareceLaMisma(icu({ type: null }), strava())).toBe(true);
  });

  it("duraciones muy distintas → no es la misma", () => {
    expect(pareceLaMisma(icu(), strava({ movingTimeS: 1200 }))).toBe(false);
  });
});

describe("emparejarConStrava", () => {
  it("empareja por id exacto cuando la actividad vino de Strava", () => {
    const mapa = emparejarConStrava(
      [icu({ id: "i7", source: "STRAVA", externalId: "999", startLocal: "2026-08-20T18:00:00" })],
      [strava({ id: 999 })],
    );
    // Ojo: la hora NO coincide (18:00 vs 07:00) y aun así empareja, porque el
    // id es prueba y la hora solo indicio.
    expect(mapa.get("i7")).toBe(999);
  });

  it("cae al emparejado aproximado cuando no hay id común", () => {
    const mapa = emparejarConStrava(
      [icu({ id: "i8", source: "GARMIN_CONNECT" })],
      [strava({ id: 1234 })],
    );
    expect(mapa.get("i8")).toBe(1234);
  });

  it("una actividad de Strava no la reclaman dos de icu", () => {
    const mapa = emparejarConStrava(
      [
        icu({ id: "iA", source: "STRAVA", externalId: "500" }),
        icu({ id: "iB", source: "GARMIN_CONNECT" }),
      ],
      [strava({ id: 500 })],
    );
    expect(mapa.get("iA")).toBe(500);
    // iB coincide en hora, pero la de Strava ya está pillada por el id exacto.
    expect(mapa.get("iB")).toBeNull();
  });

  it("lo que solo existe en intervals.icu se marca como no emparejado", () => {
    const mapa = emparejarConStrava([icu({ id: "i9" })], []);
    expect(mapa.get("i9")).toBeNull();
  });
});
