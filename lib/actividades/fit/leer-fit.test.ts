import { readFileSync } from "node:fs";
import path from "node:path";
import { FitBaseType as T, FitEncoder } from "fit-file-parser/encoder";
import { describe, expect, it } from "vitest";

import { computeTSS } from "../metrics";
import { tipoDeDeporteDelFit } from "./deporte";
import { largosDeLasVueltas } from "../largos";
import { FitNoValido, leerFit, leerTramosDelFit, pareceFit, pendienteSuavizada, potenciaNormalizada, TAMANO_MAXIMO_FIT } from "./leer-fit";

/** Los .FIT de `__fixtures__/` los escribe `scripts/generar-fixtures-fit.mjs` (ficheros FIT reales, con CRC). */
const fixture = (n: string) => new Uint8Array(readFileSync(path.join(__dirname, "__fixtures__", n)));

const UMBRALES = {
  ftpWatts: 250,
  thresholdHr: 170,
  maxHr: 190,
  thresholdPaceSPerKm: 270,
  cssSwimSPer100m: 100,
};

async function motivo(p: Promise<unknown>) {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof FitNoValido ? e.motivo : `otro: ${String(e)}`;
  }
}

describe("leerFit · bici con potencia", () => {
  it("lee deporte, hora, duración, distancia, pulso y potencia", async () => {
    const a = await leerFit(fixture("bici-potencia.fit"));
    expect(a.sportType).toBe("Ride");
    expect(a.startDateUtc).toBe("2026-12-20T09:00:00.000Z");
    // La hora local sale del propio reloj (`activity.local_timestamp`): Madrid en invierno, +1.
    expect(a.startDateLocal).toBe("2026-12-20T10:00:00");
    expect(a.movingTimeS).toBe(3600);
    expect(a.elapsedTimeS).toBe(3720);
    expect(a.distanceM).toBeCloseTo(31050, 0);
    expect(a.averageHeartrate).toBe(142);
    expect(a.averageWatts).toBe(182);
    expect(a.maxWatts).toBeGreaterThanOrEqual(284);
    expect(a.totalElevationGain).toBe(240);
    expect(a.calories).toBe(820);
    expect(a.series).toEqual({ pulso: true, potencia: true, ritmo: true, gps: true, altitud: true });
  });

  it("deja los streams a 1 s, alineados, con la forma de intervals.icu", async () => {
    const { streams } = await leerFit(fixture("bici-potencia.fit"));
    expect(streams).not.toBeNull();
    const s = streams!;
    expect(s.bucket_s).toBe(1);
    expect(s.sampled_at_s.length).toBe(3600);
    for (const k of ["heartrate", "watts", "velocity_smooth", "altitude", "cadence", "distance", "lat", "lng", "grade_smooth"] as const) {
      expect(s[k]?.length, k).toBe(3600);
    }
    expect(s.temp).toBeUndefined(); // sin temperatura en el fichero: no se guarda una serie vacía
    expect(s.lat![0]).toBeCloseTo(42.4627, 3);
  });

  it("la NP sale de la serie (series a 280 W la suben por encima de la media)", async () => {
    const a = await leerFit(fixture("bici-potencia.fit"));
    expect(a.weightedAverageWatts).toBeGreaterThan(a.averageWatts!);
    expect(a.weightedAverageWatts).toBeGreaterThan(200);
    expect(a.weightedAverageWatts).toBeLessThan(260);
  });

  it("el TSS sale de la cadena de siempre (`computeTSS`), por potencia y desde los streams", async () => {
    const a = await leerFit(fixture("bici-potencia.fit"));
    const r = computeTSS(
      {
        sportType: a.sportType,
        movingTimeS: a.movingTimeS,
        distanceM: a.distanceM,
        averageHeartrate: a.averageHeartrate,
        weightedAverageWatts: a.weightedAverageWatts,
        averageWatts: a.averageWatts,
      },
      UMBRALES,
      a.streams,
    );
    expect(r.basis).toBe("power");
    expect(r.fuente).toBe("streams");
    // 1 h a IF ≈ NP/FTP ≈ 0,9 → ~80 TSS.
    expect(r.tss).toBeGreaterThan(60);
    expect(r.tss).toBeLessThan(100);
  });
});

describe("leerFit · carrera y natación", () => {
  it("carrera solo con pulso y ritmo: rTSS por ritmo", async () => {
    const a = await leerFit(fixture("carrera-pulso.fit"));
    expect(a.sportType).toBe("Run");
    expect(a.startDateLocal).toBe("2026-12-19T18:30:00");
    expect(a.movingTimeS).toBe(2700);
    expect(a.distanceM).toBeGreaterThan(8900);
    expect(a.averageWatts).toBeNull();
    expect(a.weightedAverageWatts).toBeNull();
    expect(a.series.potencia).toBe(false);
    const r = computeTSS(
      { sportType: a.sportType, movingTimeS: a.movingTimeS, distanceM: a.distanceM, averageHeartrate: a.averageHeartrate, weightedAverageWatts: null, averageWatts: null },
      UMBRALES,
      a.streams,
    );
    expect(r.basis).toBe("pace");
    expect(r.tss).toBeGreaterThan(30);
  });

  it("sin mensaje de sesión (algunas exportaciones): lo saca de los registros y la hora de Madrid", async () => {
    const a = await leerFit(fixture("carrera-sin-sesion.fit"));
    expect(a.sportType).toBe("Workout"); // sin sesión no hay deporte: el atleta lo ve en la vista previa
    expect(a.startDateUtc).toBe("2026-12-19T17:30:00.000Z");
    expect(a.startDateLocal).toBe("2026-12-19T18:30:00");
    expect(a.movingTimeS).toBe(2699);
    expect(a.distanceM).toBeGreaterThan(8900);
    expect(a.averageHeartrate).toBeGreaterThan(130);
  });

  it("natación en piscina, sin pulso", async () => {
    const a = await leerFit(fixture("natacion-piscina.fit"));
    expect(a.sportType).toBe("Swim");
    expect(a.deporteDelReloj).toBe("swimming · lap_swimming");
    expect(a.distanceM).toBe(1500);
    expect(a.movingTimeS).toBe(1800);
    expect(a.averageHeartrate).toBeNull();
    const r = computeTSS(
      { sportType: a.sportType, movingTimeS: a.movingTimeS, distanceM: a.distanceM, averageHeartrate: null, weightedAverageWatts: null, averageWatts: null },
      UMBRALES,
      a.streams,
    );
    expect(r.basis).toBe("pace"); // sTSS por CSS
  });
});

describe("leerFit · piscina con largos", () => {
  it("lo que mide la piscina y, por vuelta, sus largos con estilo y brazadas", async () => {
    const a = await leerFit(fixture("piscina-largos.fit"));
    expect(a.sportType).toBe("Swim");
    expect(a.piscinaM).toBe(25);
    expect(a.distanceM).toBe(400);
    expect(a.vueltas).toHaveLength(5);
    expect(a.vueltas.map((v) => v.lengths?.length)).toEqual([8, 1, 4, 1, 4]);
    const largos = largosDeLasVueltas(a.vueltas as unknown as Array<Record<string, unknown>>, a.piscinaM);
    expect(largos.filter((l) => !l.descanso)).toHaveLength(16);
    expect(largos.filter((l) => l.descanso).map((l) => l.tiempo_s)).toEqual([30, 20]);
    expect(largos[0]).toMatchObject({ n: 1, estilo: "Libre", brazadas: 18, tiempo_s: 25, ritmo_100m_s: 100, swolf: 43 });
    expect(largos[9]).toMatchObject({ n: 9, estilo: "Espalda" });
    expect(largos.at(-1)).toMatchObject({ n: 16, estilo: "Braza" });
  });

  it("sin largos en el fichero, las vueltas se reparten como las de intervals.icu", () => {
    const largos = largosDeLasVueltas([{ distance: 100, moving_time: 100 }], 25);
    expect(largos).toHaveLength(4);
    expect(largos[0].estilo).toBeNull();
  });
});

describe("leerTramosDelFit · triatlón en un fichero", () => {
  it("una actividad por deporte, en orden y con lo suyo; las transiciones no son una actividad", async () => {
    const t = await leerTramosDelFit(fixture("triatlon.fit"));
    expect(t.map((a) => a.sportType)).toEqual(["OpenWaterSwim", "Ride", "Run"]);
    expect(t.map((a) => a.movingTimeS)).toEqual([300, 720, 480]);
    expect(t.map((a) => a.startDateLocal)).toEqual(["2026-12-13T10:00:00", "2026-12-13T10:06:35", "2026-12-13T10:19:35"]);
    expect(t.map((a) => a.streams!.sampled_at_s.length)).toEqual([300, 720, 480]);
    expect(t.map((a) => a.series.potencia)).toEqual([false, true, false]);
    expect(t.every((a) => a.series.gps)).toBe(true);
    // Cada distancia empieza en su cero, aunque el reloj siguiera contando.
    for (const a of t) {
      expect(a.streams!.distance![0]).toBeLessThan(50);
      expect(Math.max(...a.streams!.distance!)).toBeCloseTo(a.distanceM!, -2);
      expect(a.vueltas).toHaveLength(1);
      expect(a.piscinaM).toBeNull();
    }
  });
});

describe("leerFit · rechazos", () => {
  it("vacío, demasiado grande, no FIT, cortado", async () => {
    expect(await motivo(leerFit(new Uint8Array()))).toBe("vacio");
    expect(await motivo(leerFit(new Uint8Array(TAMANO_MAXIMO_FIT + 1)))).toBe("demasiado_grande");
    expect(await motivo(leerFit(new TextEncoder().encode("<?xml version='1.0'?><gpx></gpx>".padEnd(64))))).toBe("no_es_fit");
    const bici = fixture("bici-potencia.fit");
    expect(await motivo(leerFit(bici.slice(0, Math.floor(bici.byteLength / 2))))).toBe("danado");
  });

  it("un byte cambiado rompe el CRC", async () => {
    const bici = fixture("bici-potencia.fit").slice();
    bici[5000] ^= 0xff;
    expect(await motivo(leerFit(bici))).toBe("danado");
  });

  /** Un .FIT válido (con su CRC) con dos muestras a las horas dadas. */
  function fitCon(desde: string, hasta: string): Uint8Array {
    const enc = new FitEncoder();
    const campo = (number: number, size: number, baseType: number, value: number) => ({ number, size, baseType, value });
    enc.writeMessage(0, [campo(0, 1, T.Enum, 4)], 0);
    for (const d of [desde, hasta]) enc.writeMessage(20, [campo(253, 4, T.Uint32, FitEncoder.toFitTimestamp(new Date(d))), campo(3, 1, T.Uint8, 120)], 1);
    return enc.close();
  }

  it("una fecha o una duración imposibles se dicen, y no se reparten segundo a segundo", async () => {
    expect(await motivo(leerFit(fitCon("2026-12-20T09:00:00Z", "2026-12-20T09:30:00Z")))).toBe("ok");
    expect(await motivo(leerFit(fitCon("1995-01-01T00:00:00Z", "1995-01-01T01:00:00Z")))).toBe("fecha_imposible");
    expect(await motivo(leerFit(fitCon("2050-01-01T00:00:00Z", "2050-01-01T01:00:00Z")))).toBe("fecha_imposible");
    expect(await motivo(leerFit(fitCon("2026-01-01T00:00:00Z", "2026-03-01T00:00:00Z")))).toBe("fecha_imposible");
    expect(await motivo(leerFit(fitCon("2026-12-20T09:00:00Z", "2026-12-20T09:00:30Z")))).toBe("sin_actividad");
  });

  it("pareceFit mira la cabecera", () => {
    expect(pareceFit(fixture("carrera-pulso.fit"))).toBe(true);
    expect(pareceFit(new Uint8Array(20))).toBe(false);
  });
});

describe("piezas", () => {
  it("tipoDeDeporteDelFit", () => {
    expect(tipoDeDeporteDelFit("cycling", "indoor_cycling")).toBe("VirtualRide");
    expect(tipoDeDeporteDelFit("cycling", "virtual_activity")).toBe("VirtualRide");
    expect(tipoDeDeporteDelFit("running", "trail")).toBe("TrailRun");
    expect(tipoDeDeporteDelFit("running", "treadmill")).toBe("VirtualRun");
    expect(tipoDeDeporteDelFit("swimming", "open_water")).toBe("OpenWaterSwim");
    expect(tipoDeDeporteDelFit("training", "strength_training")).toBe("WeightTraining");
    expect(tipoDeDeporteDelFit(null, null)).toBe("Workout");
  });

  it("potenciaNormalizada: constante = la misma; a tirones, más alta", () => {
    expect(potenciaNormalizada(new Array(600).fill(200))).toBe(200);
    const tirones = Array.from({ length: 600 }, (_, i) => (Math.floor(i / 60) % 2 ? 300 : 100));
    expect(potenciaNormalizada(tirones)!).toBeGreaterThan(200);
    expect(potenciaNormalizada([100, 200])).toBeNull();
  });

  it("pendienteSuavizada: 5 m en 100 m es un 5 %", () => {
    const d = Array.from({ length: 101 }, (_, i) => i);
    const alt = d.map((x) => x * 0.05);
    const g = pendienteSuavizada(d, alt)!;
    expect(g[100]).toBeCloseTo(5, 1);
    expect(pendienteSuavizada(undefined, alt)).toBeNull();
  });
});
