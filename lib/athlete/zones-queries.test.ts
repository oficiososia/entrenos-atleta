/**
 * El ADAPTADOR: qué columna de `athlete_physiology` alimenta a qué disciplina.
 *
 * `lib/zones.ts` ya está blindado por su test de paridad. Lo que se rompe aquí
 * es más tonto y más difícil de ver: cruzar las monedas. El ritmo de carrera
 * (seg/km, ~240) pintado como natación da "4:00 /100m" — un número ordenado,
 * con la unidad correcta, y completamente falso. Nadie lo detecta a ojo.
 *
 * Por eso estos tests fijan el emparejamiento columna↔disciplina con valores
 * DISTINTOS en cada campo: si se cruzan, salta.
 */

import { describe, expect, it } from "vitest";

import { formatZoneRange } from "@/lib/zones";
import {
  buildAthleteZones,
  type AthleteThresholdInput,
  type ZoneDefinitionRow,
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

/** Las 24 filas de la BD: 8 zonas × 3 disciplinas (1 nado · 2 bici · 3 carrera). */
const DEFINITIONS: ZoneDefinitionRow[] = [1, 2, 3].flatMap((discipline_id) =>
  PCTS.map(([zone_code, label, pct_low, pct_high], i) => ({
    discipline_id,
    zone_code,
    label,
    pct_low,
    pct_high,
    order_index: i + 1,
  })),
);

const EMPTY: AthleteThresholdInput = {
  cssSwimSPer100m: null,
  thresholdPaceSPerKm: null,
  ftpWatts: null,
  bodyWeightKg: null,
};

const build = (thresholds: Partial<AthleteThresholdInput>) =>
  buildAthleteZones({
    thresholds: { ...EMPTY, ...thresholds },
    definitions: DEFINITIONS,
  });

const byKind = (thresholds: Partial<AthleteThresholdInput>) =>
  Object.fromEntries(build(thresholds).map((d) => [d.disciplineKind, d]));

describe("el atleta real: solo tiene natación (CSS 70 s/100m)", () => {
  const zones = byKind({ cssSwimSPer100m: 70 });

  it("le calcula las 8 zonas de natación", () => {
    expect(zones.natacion.zones).toHaveLength(8);
    expect(formatZoneRange(zones.natacion.zones[3], "natacion")).toBe(
      "1:07–1:14 /100m",
    );
  });

  it("NO le inventa zonas de bici ni de carrera: las deja vacías", () => {
    expect(zones.ciclismo.zones).toEqual([]);
    expect(zones.ciclismo.wattZones).toEqual([]);
    expect(zones.carrera.zones).toEqual([]);
  });

  it("aun así devuelve las 3 disciplinas, para poder declarar el hueco", () => {
    // Omitir la disciplina sin umbral la haría desaparecer de la pantalla y
    // el atleta no sabría que le falta un dato: peor que enseñar el hueco.
    expect(Object.keys(zones).sort()).toEqual([
      "carrera",
      "ciclismo",
      "natacion",
    ]);
    expect(zones.ciclismo.thresholdWatts).toBeNull();
    expect(zones.carrera.thresholdPaceSeconds).toBeNull();
  });
});

describe("emparejamiento columna ↔ disciplina (el cruce silencioso)", () => {
  // Tres valores bien distintos: si una columna cae en la disciplina que no
  // es, el rango resultante no se parece en nada al esperado.
  const zones = byKind({
    cssSwimSPer100m: 70, // seg/100m
    thresholdPaceSPerKm: 240, // seg/km
    ftpWatts: 250, // vatios absolutos
    bodyWeightKg: 70,
  });

  it("css_swim_s_per_100m → natación, en /100m", () => {
    expect(zones.natacion.thresholdPaceSeconds).toBe(70);
    expect(formatZoneRange(zones.natacion.zones[3], "natacion")).toBe(
      "1:07–1:14 /100m",
    );
  });

  it("threshold_pace_s_per_km → carrera, en /km", () => {
    expect(zones.carrera.thresholdPaceSeconds).toBe(240);
    expect(formatZoneRange(zones.carrera.zones[3], "carrera")).toBe(
      "3:49–4:15 /km",
    );
  });

  it("ftp_watts + peso → ciclismo en W/kg (250 W / 70 kg = 3.57)", () => {
    expect(zones.ciclismo.thresholdWatts).toBe(250);
    expect(zones.ciclismo.thresholdCyclingDecimal).toBe(3.57);
    expect(formatZoneRange(zones.ciclismo.zones[3], "ciclismo")).toBe(
      "3.36–3.75 W/kg",
    );
  });

  it("ciclismo lleva ADEMÁS los mismos % en vatios absolutos", () => {
    // Es lo que marca el ciclo-computador. Mismo modelo, otra unidad.
    const z4 = zones.ciclismo.wattZones[3];
    expect(z4.zoneCode).toBe("Z4");
    expect(z4.low).toBe(235); // 250 × 0.94
    expect(z4.high).toBe(262.5); // 250 × 1.05
  });

  it("ni la natación ni la carrera arrastran vatios", () => {
    expect(zones.natacion.wattZones).toEqual([]);
    expect(zones.carrera.wattZones).toEqual([]);
    expect(zones.natacion.thresholdCyclingDecimal).toBeNull();
    expect(zones.carrera.thresholdWatts).toBeNull();
  });
});

describe("ciclismo sin peso informado", () => {
  const bici = byKind({ ftpWatts: 250, bodyWeightKg: null }).ciclismo;

  it("no puede dar W/kg — y no se lo inventa", () => {
    expect(bici.thresholdCyclingDecimal).toBeNull();
    expect(bici.zones).toEqual([]);
  });

  it("pero SÍ da los vatios, que es el dato que el atleta puede usar", () => {
    // Perder la tabla entera por no saber el peso sería tirar un dato bueno.
    expect(bici.wattZones).toHaveLength(8);
    expect(bici.wattZones[3].low).toBe(235);
    expect(bici.thresholdWatts).toBe(250);
  });
});

describe("bordes", () => {
  it("umbrales a 0, negativos o no finitos se tratan como ausentes", () => {
    for (const bad of [0, -70, Number.NaN, Number.POSITIVE_INFINITY]) {
      const z = byKind({
        cssSwimSPer100m: bad,
        thresholdPaceSPerKm: bad,
        ftpWatts: bad,
        bodyWeightKg: 70,
      });
      expect(z.natacion.zones).toEqual([]);
      expect(z.carrera.zones).toEqual([]);
      expect(z.ciclismo.zones).toEqual([]);
      expect(z.ciclismo.wattZones).toEqual([]);
    }
  });

  it("un peso absurdo no tumba el ciclismo: caen los W/kg, quedan los vatios", () => {
    const bici = byKind({ ftpWatts: 250, bodyWeightKg: 0 }).ciclismo;
    expect(bici.zones).toEqual([]);
    expect(bici.wattZones).toHaveLength(8);
  });

  it("sin `zone_definitions` no hay nada que enseñar", () => {
    expect(
      buildAthleteZones({
        thresholds: { ...EMPTY, cssSwimSPer100m: 70 },
        definitions: [],
      }),
    ).toEqual([]);
  });

  it("ignora un discipline_id que no conocemos en vez de reventar", () => {
    const withGhost = buildAthleteZones({
      thresholds: { ...EMPTY, cssSwimSPer100m: 70 },
      definitions: [
        ...DEFINITIONS,
        { ...DEFINITIONS[0], discipline_id: 99, zone_code: "Z1" },
      ],
    });
    expect(withGhost.map((d) => d.disciplineId)).toEqual([1, 2, 3]);
  });

  it("devuelve las disciplinas en el orden del entrenador: nado, bici, carrera", () => {
    expect(build({ cssSwimSPer100m: 70 }).map((d) => d.disciplineKind)).toEqual([
      "natacion",
      "ciclismo",
      "carrera",
    ]);
  });
});
