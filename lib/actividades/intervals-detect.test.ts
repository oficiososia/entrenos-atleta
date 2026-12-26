import { describe, expect, it } from "vitest";

import { repeticionesDeLaFicha } from "./ficha";
import { detectIntervals, type CompactStreamsLike } from "./intervals-detect";
import type { PhysiologyThresholds } from "./metrics";
import { buildOverlay } from "./overlay";
import type { WorkoutStructure } from "@/lib/workouts/structure";

/**
 * Las series, sobre lo que graba un reloj de verdad: UNA MUESTRA POR SEGUNDO
 * (`CUBO_STREAMS_S`), con el pedaleo que sube y baja, los segundos sin
 * pedalear, los semáforos y las cuestas. Lo que se pide es que un rodaje no
 * salga con series que nadie hizo y que las de verdad salgan todas.
 */

const UMBRALES: PhysiologyThresholds = { ftpWatts: 250, thresholdHr: 170, maxHr: 188, thresholdPaceSPerKm: 240, cssSwimSPer100m: 95 };

/** Azar con semilla: la misma salida en cada pasada. */
function azarDe(semilla: number) {
  let a = semilla;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Tramo = [segundos: number, objetivo: number];
const min = (m: number) => m * 60;
const veces = (n: number, ...t: Tramo[]) => Array.from({ length: n }, () => t).flat();

/** Vatios segundo a segundo: el objetivo con el vaivén del pedaleo (±15 %) y, de vez en cuando, dos segundos sin dar pedales. */
function vatios(tramos: Tramo[], semilla = 1, vaiven = 0.15): CompactStreamsLike {
  const r = azarDe(semilla);
  const watts: number[] = [];
  let v = 0;
  let parado = 0;
  for (const [s, w] of tramos) {
    for (let i = 0; i < s; i++) {
      v = 0.7 * v + 0.3 * (r() * 2 - 1) * 2.4;
      if (parado === 0 && r() < 0.004) parado = 2;
      watts.push(parado > 0 ? 0 : Math.max(0, Math.round(w * (1 + vaiven * v))));
      if (parado > 0) parado--;
    }
  }
  return { bucket_s: 1, sampled_at_s: watts.map((_, i) => i), watts };
}

/** Velocidad segundo a segundo a partir de ritmos en s/km, con el temblor del GPS. */
function ritmos(tramos: Tramo[], semilla = 1): CompactStreamsLike {
  const r = azarDe(semilla);
  const velocity_smooth: number[] = [];
  let v = 0;
  for (const [s, ritmo] of tramos) {
    for (let i = 0; i < s; i++) {
      v = 0.85 * v + 0.15 * (r() * 2 - 1);
      velocity_smooth.push(+((1000 / ritmo) * (1 + 0.12 * v)).toFixed(2));
    }
  }
  return { bucket_s: 1, sampled_at_s: velocity_smooth.map((_, i) => i), velocity_smooth };
}

/** Lo que de verdad hizo entre dos segundos, con sus segundos sin pedalear: contra esto se mide, no contra el objetivo. */
const mediaReal = (s: CompactStreamsLike, desde: number, dura: number) => s.watts!.slice(desde, desde + dura).reduce((a, b) => a + b, 0) / dura;

const series = (s: CompactStreamsLike, d: "ciclismo" | "carrera" = "ciclismo") => detectIntervals(s, d, UMBRALES);

const plan = (...steps: unknown[]) => ({ steps }) as unknown as WorkoutStructure;
const paso = (duration_s: number, zone: string) => ({ type: "interval", duration_s, target: { zone } });
const rec = (duration_s: number) => ({ type: "rest", duration_s, target: { zone: "Z1" } });
const repite = (reps: number, ...children: unknown[]) => ({ type: "repeat", reps, children });
const VATIOS_DE = (z: string) => ({ Z2: { min: 140, max: 187 }, Z4: { min: 228, max: 262 }, Z5: { min: 265, max: 300 } })[z] ?? null;
const enLaFicha = (s: CompactStreamsLike, estructura: WorkoutStructure | null) =>
  repeticionesDeLaFicha(series(s), buildOverlay(estructura, s.sampled_at_s.length, "ciclismo"), VATIOS_DE);

const SEMILLAS = Array.from({ length: 20 }, (_, i) => i + 1);

describe("un rodaje constante no tiene series", () => {
  it.each(SEMILLAS)("rodaje de 90 min en Z2 (semilla %i)", (semilla) => {
    expect(series(vatios([[min(90), 175]], semilla))).toEqual([]);
  });

  it.each(SEMILLAS)("una hora rozando el umbral de detección es un esfuerzo, no veinte (semilla %i)", (semilla) => {
    // 225 W es justo el 90 % de 250: el vaivén lo cruza a cada momento.
    expect(series(vatios([[min(10), 140], [min(60), 225], [min(10), 130]], semilla)).length).toBeLessThanOrEqual(1);
  });

  it.each(SEMILLAS)("con toboganes suaves alrededor del umbral, tampoco (semilla %i)", (semilla) => {
    const ondas = Array.from({ length: 24 }, (_, i): Tramo => [150, i % 2 ? 238 : 212]);
    expect(series(vatios(ondas, semilla)).length).toBeLessThanOrEqual(1);
  });

  it("corriendo: un rodaje vivo con el GPS temblando", () => {
    for (const semilla of SEMILLAS) expect(series(ritmos([[min(50), 268]], semilla), "carrera").length).toBeLessThanOrEqual(1);
  });

  it("por pulso: lo que sube y baja en las cuestas no son series", () => {
    const heartrate = Array.from({ length: min(70) }, (_, i) => Math.round(153 + 6 * Math.sin(i / 90) + 2 * Math.sin(i / 7)));
    expect(detectIntervals({ bucket_s: 1, sampled_at_s: heartrate.map((_, i) => i), heartrate }, "carrera", UMBRALES).length).toBeLessThanOrEqual(1);
  });
});

describe("las series de verdad salen todas", () => {
  it.each(SEMILLAS)("2 × 20 min a umbral (semilla %i)", (semilla) => {
    const salida = vatios([[min(15), 150], [min(20), 245], [min(5), 120], [min(20), 242], [min(10), 130]], semilla);
    const s = series(salida);
    expect(s).toHaveLength(2);
    s.forEach((x, i) => {
      const desde = min(i === 0 ? 15 : 40);
      expect(Math.abs(x.start_s - desde)).toBeLessThanOrEqual(45);
      expect(Math.abs(x.duration_s - min(20))).toBeLessThanOrEqual(45);
      expect(Math.abs(x.mean_watts! / mediaReal(salida, desde, min(20)) - 1)).toBeLessThanOrEqual(0.02);
    });
  });

  it.each(SEMILLAS)("10 × 1 min con 1 min suave (semilla %i)", (semilla) => {
    const salida = vatios([[min(15), 150], ...veces(10, [60, 300], [60, 120]), [min(10), 130]], semilla);
    const s = series(salida);
    expect(s).toHaveLength(10);
    s.forEach((x, i) => {
      expect(Math.abs(x.start_s - min(15 + 2 * i))).toBeLessThanOrEqual(15);
      expect(Math.abs(x.duration_s - 60)).toBeLessThanOrEqual(15);
      expect(Math.abs(x.mean_watts! / mediaReal(salida, min(15 + 2 * i), 60) - 1)).toBeLessThanOrEqual(0.08);
    });
  });

  it("corriendo: 6 × 1.000 m con trote", () => {
    const s = series(ritmos([[min(15), 330], ...veces(6, [230, 230], [90, 360]), [min(8), 340]]), "carrera");
    expect(s).toHaveLength(6);
    for (const x of s) expect(Math.abs(x.mean_pace_s_per_km! - 230)).toBeLessThanOrEqual(6);
  });

  it("un semáforo a mitad de serie no la parte, y la autopausa entre dos sí las separa", () => {
    const uno = vatios([[min(10), 150], [min(8), 250], [8, 0], [min(8), 250], [min(10), 130]]);
    expect(series(uno)).toHaveLength(1);
    // Autopausa: el reloj no graba nada durante tres minutos.
    const dos = vatios([[min(8), 250], [min(8), 250]]);
    dos.sampled_at_s = dos.sampled_at_s.map((t) => (t < min(8) ? t : t + 180));
    expect(series(dos)).toHaveLength(2);
  });

  it("con cubos de 5 s y de 30 s sale lo mismo", () => {
    const fino = vatios([[min(15), 150], ...veces(5, [min(4), 285], [min(3), 120]), [min(10), 130]]);
    for (const cubo of [5, 30]) {
      const watts: number[] = [];
      for (let i = 0; i < fino.watts!.length; i += cubo) watts.push(fino.watts!.slice(i, i + cubo).reduce((a, b) => a + b, 0) / cubo);
      expect(series({ bucket_s: cubo, sampled_at_s: watts.map((_, i) => i * cubo), watts })).toHaveLength(5);
    }
  });
});

describe("en la ficha, las series solo salen si son las del plan", () => {
  const DOS_POR_VEINTE = plan(paso(min(15), "Z2"), repite(2, paso(min(20), "Z4"), rec(min(5))), paso(min(10), "Z2"));
  const DIEZ_POR_UNO = plan(paso(min(15), "Z2"), repite(10, paso(60, "Z5"), rec(60)), paso(min(10), "Z2"));

  it("2 × 20 y 10 × 1 min hechos como tocaba: plan contra hecho", () => {
    const dos = enLaFicha(vatios([[min(15), 150], [min(20), 245], [min(5), 120], [min(20), 242], [min(15), 130]]), DOS_POR_VEINTE);
    expect(dos).toMatchObject({ delPlan: 2, zona: "Z4", banda: { min: 228, max: 262 } });
    expect(dos!.repeticiones.map((x) => x.enBanda)).toEqual([true, true]);
    const diez = enLaFicha(vatios([[min(15), 150], ...veces(10, [60, 285], [60, 120]), [min(10), 130]]), DIEZ_POR_UNO);
    expect(diez).toMatchObject({ delPlan: 10, zona: "Z5" });
    expect(diez!.repeticiones).toHaveLength(10);
  });

  it("dejó dos sin hacer: salen las ocho que hizo", () => {
    const r = enLaFicha(vatios([[min(15), 150], ...veces(8, [60, 285], [60, 120]), [min(14), 130]]), DIEZ_POR_UNO);
    expect(r).toMatchObject({ delPlan: 10 });
    expect(r!.repeticiones).toHaveLength(8);
  });

  it("tocaban series y salió a rodar por cuestas: no se inventa ninguna", () => {
    // Siete repechos largos por encima del umbral, con sus bajadas.
    const cuestas = vatios([[min(10), 150], ...veces(7, [min(4), 250], [min(5), 110]), [min(8), 130]]);
    expect(series(cuestas)).toHaveLength(7);
    expect(enLaFicha(cuestas, DOS_POR_VEINTE)).toBeNull();
    expect(enLaFicha(vatios([[min(75), 175]]), DOS_POR_VEINTE)).toBeNull();
  });

  it("tocaban 5 × 4 min y salió con tres oleadas largas y lentas: no son tres de las cinco", () => {
    // Una onda de 21 min: por encima del umbral unos 7, y sube y baja poco a poco.
    const n = min(63);
    const r = azarDe(3);
    const watts = Array.from({ length: n }, (_, i) => Math.round(171 * (1 + 0.18 * Math.sin((i / n) * Math.PI * 6)) ** 2 * (1.12 + 0.1 * (r() - 0.5))));
    const cinco = plan(paso(min(15), "Z2"), repite(5, paso(min(4), "Z5"), rec(min(3))), paso(min(15), "Z2"));
    const olas = { bucket_s: 1, sampled_at_s: watts.map((_, i) => i), watts };
    expect(series(olas)).toHaveLength(3);
    expect(enLaFicha(olas, cinco)).toBeNull();
  });

  it("tocaba un rodaje: aunque apretara en los repechos, no hay series que enseñar", () => {
    const cuestas = vatios([[min(10), 150], ...veces(7, [min(4), 250], [min(5), 110]), [min(8), 130]]);
    expect(enLaFicha(cuestas, plan(paso(min(80), "Z2")))).toBeNull();
  });

  it("el plan mezcla dos intensidades fuertes: no hay una banda con la que comparar", () => {
    const mezcla = vatios([[min(10), 150], ...veces(3, [min(8), 245], [min(4), 120]), ...veces(5, [60, 290], [60, 120])]);
    expect(enLaFicha(mezcla, plan(paso(min(10), "Z2"), repite(3, paso(min(8), "Z4"), rec(min(4))), repite(5, paso(60, "Z5"), rec(60))))).toBeNull();
  });

  it("el plan sin pasos (solo texto): salen si son claramente iguales, y si no, no", () => {
    expect(enLaFicha(vatios([[min(15), 150], ...veces(10, [60, 300], [60, 120]), [min(10), 130]]), null)!.repeticiones).toHaveLength(10);
    const irregulares = vatios([[min(10), 150], [50, 250], [min(3), 110], [min(6), 240], [min(2), 110], [min(2), 300], [min(5), 110], [min(11), 235], [min(5), 120]]);
    expect(enLaFicha(irregulares, null)).toBeNull();
  });
});
