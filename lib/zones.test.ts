/**
 * TEST DE PARIDAD de `lib/zones.ts` con `entrenos-online/lib/zones.ts`.
 *
 * `lib/zones.ts` es una COPIA del fichero del entrenador. Una copia sin
 * guardarraíl es una bomba de relojería: los dos ficheros derivan en silencio
 * y la misma "Z4" pasa a significar dos ritmos distintos según quién la mire
 * — que es exactamente el bug que este trabajo viene a cerrar.
 *
 * Por eso aquí NO hay `toBeCloseTo` genéricos ni aserciones de forma: hay
 * VALORES NUMÉRICOS CONCRETOS, calculados con la fórmula del entrenador sobre
 * las `zone_definitions` reales de la BD compartida. Si cualquiera de las dos
 * copias cambia una fórmula, un redondeo o el sentido de la inversión de
 * ritmo, estos números dejan de salir y el test grita.
 *
 * Si este test falla: NO lo relajes. Ve a `entrenos-online/lib/zones.ts`,
 * mira qué cambió y sincroniza las dos copias.
 *
 * ---------------------------------------------------------------------------
 * EL ERROR QUE ESTE TEST EXISTE PARA CAZAR
 *
 * Natación y carrera se miden en RITMO (segundos por unidad), pero
 * `zone_definitions` guarda fracciones de VELOCIDAD. Como velocidad = espacio
 * / tiempo, la dirección SE INVIERTE: `pace = pace_umbral / pct`. El `pct_high`
 * (más rápido) produce MENOS segundos.
 *
 * Invertir el signo produce una tabla perfectamente plausible a ojo — números
 * ordenados, unidades correctas — y completamente mentirosa: Z4 saldría MÁS
 * LENTA que Z2. De ahí la aserción explícita de dirección al final.
 * ---------------------------------------------------------------------------
 */

import { describe, expect, it } from "vitest";

import { formatCyclingPower, formatPace } from "./format";
import {
  DISCIPLINE_KIND_BY_ID,
  computeAthleteZones,
  computePaceZone,
  computePowerZone,
  formatPowerValue,
  formatZoneRange,
  type DisciplineKind,
  type ZoneRange,
} from "./zones";

/**
 * Las 24 filas reales de `zone_definitions` son estas 8 repetidas para las 3
 * disciplinas (mismos % en las tres). Copiadas del seed de
 * `entrenos-online/supabase/migrations/20260528000000_athlete_thresholds_and_zones.sql`.
 * El umbral cae DENTRO de Z4: es la zona que cruza el 1.000.
 */
const ZONE_DEFS = [
  { zone_code: "Z1", label: "Recuperación", pct_low: 0.6, pct_high: 0.75, order_index: 1 },
  { zone_code: "Z2", label: "Aeróbico base", pct_low: 0.75, pct_high: 0.85, order_index: 2 },
  { zone_code: "Z3", label: "Tempo", pct_low: 0.85, pct_high: 0.94, order_index: 3 },
  { zone_code: "Z4", label: "Umbral", pct_low: 0.94, pct_high: 1.05, order_index: 4 },
  { zone_code: "Z5", label: "Sobre-umbral", pct_low: 1.05, pct_high: 1.12, order_index: 5 },
  { zone_code: "Z6", label: "VO2max", pct_low: 1.12, pct_high: 1.2, order_index: 6 },
  { zone_code: "Z7", label: "Anaeróbico", pct_low: 1.2, pct_high: 1.35, order_index: 7 },
  { zone_code: "Z8", label: "Neuromuscular", pct_low: 1.35, pct_high: 1.6, order_index: 8 },
] as const;

/** Redondeo a 4 decimales para poder fijar el crudo con `toBe` exacto. */
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

const zonesOf = (discipline: DisciplineKind, threshold: number): ZoneRange[] =>
  computeAthleteZones({
    discipline,
    thresholdPaceSeconds: discipline === "ciclismo" ? null : threshold,
    thresholdCyclingDecimal: discipline === "ciclismo" ? threshold : null,
    definitions: ZONE_DEFS,
  });

const rendered = (discipline: DisciplineKind, threshold: number) =>
  zonesOf(discipline, threshold).map(
    (z) => `${z.zoneCode} ${formatZoneRange(z, discipline)}`,
  );

/* ========================================================================== */
/* 1. EL CASO REAL DEL ATLETA — natación, umbral 70 s/100m                    */
/* ========================================================================== */

describe("natación · umbral 70 s/100m (el atleta real de esta app)", () => {
  it("produce estos 8 rangos exactos y no otros", () => {
    expect(rendered("natacion", 70)).toEqual([
      "Z1 1:33–1:57 /100m",
      "Z2 1:22–1:33 /100m",
      "Z3 1:14–1:22 /100m",
      "Z4 1:07–1:14 /100m",
      "Z5 1:02–1:07 /100m",
      "Z6 0:58–1:02 /100m",
      "Z7 0:52–0:58 /100m",
      "Z8 0:44–0:52 /100m",
    ]);
  });

  it("fija los segundos crudos de las 8 zonas (low = lento, high = rápido)", () => {
    // 70 / pct, zona a zona. Los formateados de arriba salen de estos números.
    expect(zonesOf("natacion", 70).map((z) => [r4(z.low), r4(z.high)])).toEqual([
      [116.6667, 93.3333], // Z1  70/0.60 · 70/0.75
      [93.3333, 82.3529], // Z2  70/0.75 · 70/0.85
      [82.3529, 74.4681], // Z3  70/0.85 · 70/0.94
      [74.4681, 66.6667], // Z4  70/0.94 · 70/1.05
      [66.6667, 62.5], // Z5  70/1.05 · 70/1.12
      [62.5, 58.3333], // Z6  70/1.12 · 70/1.20
      [58.3333, 51.8519], // Z7  70/1.20 · 70/1.35
      [51.8519, 43.75], // Z8  70/1.35 · 70/1.60
    ]);
  });

  it("mete el umbral DENTRO de Z4 — 70 s cae entre sus dos extremos", () => {
    const z4 = zonesOf("natacion", 70)[3];
    expect(z4.zoneCode).toBe("Z4");
    expect(z4.high).toBeLessThan(70); // extremo rápido: menos segundos
    expect(z4.low).toBeGreaterThan(70); // extremo lento: más segundos
  });

  it("las zonas son contiguas: el extremo rápido de una es el lento de la siguiente", () => {
    const zs = zonesOf("natacion", 70);
    for (let i = 1; i < zs.length; i++) {
      expect(zs[i].low).toBe(zs[i - 1].high);
    }
  });
});

/* ========================================================================== */
/* 2. LA DIRECCIÓN — el error fácil de este dominio                           */
/* ========================================================================== */

describe("dirección del ritmo (la zona más dura es la de MENOS segundos)", () => {
  it("Z4 es más rápida que Z2 en segundos, no al revés", () => {
    const [, z2, , z4] = zonesOf("natacion", 70);
    expect(z4.low).toBeLessThan(z2.low);
    expect(z4.high).toBeLessThan(z2.high);
    // Y en texto, que es lo que ve el atleta: 1:07 vs 1:22.
    expect(formatZoneRange(z4, "natacion")).toBe("1:07–1:14 /100m");
    expect(formatZoneRange(z2, "natacion")).toBe("1:22–1:33 /100m");
  });

  it("de Z1 a Z8 los segundos SIEMPRE bajan (nunca suben)", () => {
    for (const [kind, th] of [
      ["natacion", 70],
      ["carrera", 240],
    ] as const) {
      const zs = zonesOf(kind, th);
      for (let i = 1; i < zs.length; i++) {
        expect(zs[i].low).toBeLessThan(zs[i - 1].low);
        expect(zs[i].high).toBeLessThan(zs[i - 1].high);
      }
    }
  });

  it("en ciclismo NO se invierte: de Z1 a Z8 los W/kg suben", () => {
    const zs = zonesOf("ciclismo", 4);
    for (let i = 1; i < zs.length; i++) {
      expect(zs[i].low).toBeGreaterThan(zs[i - 1].low);
      expect(zs[i].high).toBeGreaterThan(zs[i - 1].high);
    }
    // Y dentro de cada zona, low <= high (al contrario que en pace).
    for (const z of zs) expect(z.low).toBeLessThan(z.high);
  });

  it("computePaceZone invierte y computePowerZone no — el núcleo del asunto", () => {
    // Mismo pct_high (1.05, el extremo duro de Z4) en las dos fórmulas.
    expect(r4(computePaceZone(70, 0.94, 1.05).fastest)).toBe(66.6667); // menos seg
    expect(r4(computePaceZone(70, 0.94, 1.05).slowest)).toBe(74.4681); // más seg
    expect(r4(computePowerZone(4, 0.94, 1.05).high)).toBe(4.2); // más W/kg
    expect(r4(computePowerZone(4, 0.94, 1.05).low)).toBe(3.76);
  });
});

/* ========================================================================== */
/* 3. CICLISMO — W/kg                                                         */
/* ========================================================================== */

describe("ciclismo · FTP 4.00 W/kg", () => {
  // Coma decimal (es-ES) desde el arreglo de formato profesional del
  // 2026-08-28: los VALORES no cambiaron un ápice (ver "fija los W/kg
  // crudos" debajo, que sigue en punto porque son números, no texto) — solo
  // cómo se escriben. Si esto falla por el separador, no es paridad rota con
  // el entrenador; es que `formatCyclingPower` volvió a escribir en inglés.
  it("produce estos 8 rangos exactos en W/kg", () => {
    expect(rendered("ciclismo", 4)).toEqual([
      "Z1 2,40–3,00 W/kg",
      "Z2 3,00–3,40 W/kg",
      "Z3 3,40–3,76 W/kg",
      "Z4 3,76–4,20 W/kg",
      "Z5 4,20–4,48 W/kg",
      "Z6 4,48–4,80 W/kg",
      "Z7 4,80–5,40 W/kg",
      "Z8 5,40–6,40 W/kg",
    ]);
  });

  it("fija los W/kg crudos de las 8 zonas", () => {
    expect(zonesOf("ciclismo", 4).map((z) => [r4(z.low), r4(z.high)])).toEqual([
      [2.4, 3],
      [3, 3.4],
      [3.4, 3.76],
      [3.76, 4.2],
      [4.2, 4.48],
      [4.48, 4.8],
      [4.8, 5.4],
      [5.4, 6.4],
    ]);
  });

  it("el umbral cae dentro de Z4 (4.00 entre 3.76 y 4.20)", () => {
    const z4 = zonesOf("ciclismo", 4)[3];
    expect(z4.low).toBeLessThan(4);
    expect(z4.high).toBeGreaterThan(4);
  });

  it("el modelo es una FRACCIÓN: los mismos % sobre 250 W dan vatios absolutos", () => {
    // `zone_definitions.pct_*` son fracciones del umbral, así que valen en
    // cualquier unidad lineal. El entrenador planifica en W/kg; el atleta lee
    // vatios en su ciclo-computador. Es la MISMA zona, no otro cálculo.
    expect(zonesOf("ciclismo", 250).map((z) => [r4(z.low), r4(z.high)])).toEqual([
      [150, 187.5],
      [187.5, 212.5],
      [212.5, 235],
      [235, 262.5],
      [262.5, 280],
      [280, 300],
      [300, 337.5],
      [337.5, 400],
    ]);
  });
});

/* ========================================================================== */
/* 4. CARRERA — ritmo /km                                                     */
/* ========================================================================== */

describe("carrera · umbral 4:00 /km (240 s)", () => {
  it("produce estos 8 rangos exactos en /km", () => {
    expect(rendered("carrera", 240)).toEqual([
      "Z1 5:20–6:40 /km",
      "Z2 4:42–5:20 /km",
      "Z3 4:15–4:42 /km",
      "Z4 3:49–4:15 /km",
      "Z5 3:34–3:49 /km",
      "Z6 3:20–3:34 /km",
      "Z7 2:58–3:20 /km",
      "Z8 2:30–2:58 /km",
    ]);
  });

  it("fija los segundos crudos de las 8 zonas", () => {
    expect(zonesOf("carrera", 240).map((z) => [r4(z.low), r4(z.high)])).toEqual([
      [400, 320],
      [320, 282.3529],
      [282.3529, 255.3191],
      [255.3191, 228.5714],
      [228.5714, 214.2857],
      [214.2857, 200],
      [200, 177.7778],
      [177.7778, 150],
    ]);
  });

  it("usa /km y no /100m — la unidad la manda la disciplina", () => {
    const z4Run = zonesOf("carrera", 240)[3];
    expect(formatZoneRange(z4Run, "carrera")).toContain("/km");
    expect(formatZoneRange(z4Run, "carrera")).not.toContain("/100m");
  });
});

/* ========================================================================== */
/* 5. BORDES — sin umbral no se inventa nada                                  */
/* ========================================================================== */

describe("bordes: sin umbral válido devuelve [] (nunca ceros)", () => {
  const KINDS: DisciplineKind[] = ["natacion", "ciclismo", "carrera"];

  it("null, undefined, 0 y negativo → [] en las 3 disciplinas", () => {
    for (const discipline of KINDS) {
      for (const bad of [null, undefined, 0, -1, -70]) {
        expect(
          computeAthleteZones({
            discipline,
            thresholdPaceSeconds: bad,
            thresholdCyclingDecimal: bad,
            definitions: ZONE_DEFS,
          }),
        ).toEqual([]);
      }
    }
  });

  it("el umbral de la OTRA moneda no sirve: pace no alimenta ciclismo ni al revés", () => {
    // Un FTP guardado no debe hacer aparecer zonas de natación, ni un CSS
    // zonas de bici. Cruzar las monedas sería una tabla inventada.
    expect(
      computeAthleteZones({
        discipline: "ciclismo",
        thresholdPaceSeconds: 70,
        thresholdCyclingDecimal: null,
        definitions: ZONE_DEFS,
      }),
    ).toEqual([]);
    expect(
      computeAthleteZones({
        discipline: "natacion",
        thresholdPaceSeconds: null,
        thresholdCyclingDecimal: 4,
        definitions: ZONE_DEFS,
      }),
    ).toEqual([]);
  });

  it("sin definiciones no hay zonas, aunque el umbral sea bueno", () => {
    expect(
      computeAthleteZones({
        discipline: "natacion",
        thresholdPaceSeconds: 70,
        definitions: [],
      }),
    ).toEqual([]);
  });
});

/* ========================================================================== */
/* 6. CONTRATO DEL MÓDULO                                                     */
/* ========================================================================== */

describe("contrato del módulo", () => {
  it("ordena por order_index aunque lleguen desordenadas", () => {
    const shuffled = [...ZONE_DEFS].reverse();
    const zs = computeAthleteZones({
      discipline: "natacion",
      thresholdPaceSeconds: 70,
      definitions: shuffled,
    });
    expect(zs.map((z) => z.zoneCode)).toEqual([
      "Z1",
      "Z2",
      "Z3",
      "Z4",
      "Z5",
      "Z6",
      "Z7",
      "Z8",
    ]);
  });

  it("cae al código de zona cuando la etiqueta viene null", () => {
    const zs = computeAthleteZones({
      discipline: "natacion",
      thresholdPaceSeconds: 70,
      definitions: [
        { zone_code: "Z4", label: null, pct_low: 0.94, pct_high: 1.05, order_index: 4 },
      ],
    });
    expect(zs[0].label).toBe("Z4");
  });

  it("mapea los discipline_id de la BD compartida (1 nado · 2 bici · 3 carrera)", () => {
    expect(DISCIPLINE_KIND_BY_ID[1]).toBe("natacion");
    expect(DISCIPLINE_KIND_BY_ID[2]).toBe("ciclismo");
    expect(DISCIPLINE_KIND_BY_ID[3]).toBe("carrera");
    expect(DISCIPLINE_KIND_BY_ID[99]).toBeUndefined();
  });

  it("formatPowerValue es el helper puntual de W/kg", () => {
    expect(formatPowerValue(4)).toBe("4,00 W/kg");
    expect(formatPowerValue(3.756)).toBe("3,76 W/kg");
    expect(formatPowerValue(null)).toBe("—");
    expect(formatPowerValue(undefined)).toBe("—");
  });
});

/* ========================================================================== */
/* 7. LOS FORMATEADORES ESPEJO (`lib/format.ts`)                              */
/* ========================================================================== */

describe("lib/format.ts · espejo parcial del formato del entrenador", () => {
  it("formatPace recibe SEGUNDOS de ritmo y una unidad explícita", () => {
    expect(formatPace(120, "100m")).toBe("2:00 /100m");
    expect(formatPace(360, "km")).toBe("6:00 /km");
    expect(formatPace(67, "100m")).toBe("1:07 /100m");
    expect(formatPace(59, "100m")).toBe("0:59 /100m");
    expect(formatPace(3600, "km")).toBe("60:00 /km");
  });

  it("formatPace redondea a segundo entero y rellena a dos dígitos", () => {
    expect(formatPace(66.6667, "100m")).toBe("1:07 /100m"); // 66.67 → 67
    expect(formatPace(74.4681, "100m")).toBe("1:14 /100m"); // 74.47 → 74
    expect(formatPace(62.5, "100m")).toBe("1:03 /100m"); // .5 redondea arriba
    expect(formatPace(60.4, "100m")).toBe("1:00 /100m");
  });

  it("formatPace: sin dato no inventa un 0:00", () => {
    expect(formatPace(null, "km")).toBe("—");
    expect(formatPace(undefined, "km")).toBe("—");
    expect(formatPace(0, "km")).toBe("—");
    expect(formatPace(-10, "km")).toBe("—");
    expect(formatPace(NaN, "km")).toBe("—");
  });

  it("formatCyclingPower da siempre 2 decimales con coma, y raya si no hay dato", () => {
    expect(formatCyclingPower(4)).toBe("4,00 W/kg");
    expect(formatCyclingPower(3.7)).toBe("3,70 W/kg");
    expect(formatCyclingPower(0)).toBe("0,00 W/kg");
    expect(formatCyclingPower(null)).toBe("—");
    expect(formatCyclingPower(NaN)).toBe("—");
  });

  it("4 cifras no agrupan (RAE, igual que el resto del repo) — el rango real es 0–10 W/kg, pero el formateador no lo asume", () => {
    expect(formatCyclingPower(1234.5)).toBe("1234,50 W/kg");
  });

  it("NO es el formatPace de lib/strava/format: aquel toma m/s", () => {
    // Guardarraíl contra el import equivocado. 4.1 como SEGUNDOS de ritmo es
    // "0:04"; el de strava lo leería como 4.1 m/s → ~4:04 /km. Si algún día
    // este de aquí devolviera algo con "4:0", es que se cruzaron los módulos.
    expect(formatPace(4.1, "km")).toBe("0:04 /km");
  });
});

describe("formatZoneRange sin umbral — el arreglo del entrenador que no había cruzado", () => {
  // Sin umbral, `computePaceZone` propaga 0 y esto imprimía "—–—": tres rayas
  // que se leen como texto roto, no como "no hay dato". El entrenador lo
  // arregló el 2026-08-29 (`d58beed`); la copia de aquí seguía igual.
  const vacia = { zoneCode: "Z4", label: "Umbral", low: 0, high: 0 };

  it("un extremo a 0 devuelve una sola raya", () => {
    expect(formatZoneRange(vacia, "carrera")).toBe("—");
    expect(formatZoneRange(vacia, "natacion")).toBe("—");
    expect(formatZoneRange(vacia, "ciclismo")).toBe("—");
  });

  it("un extremo no finito también", () => {
    expect(formatZoneRange({ ...vacia, low: 240, high: Number.NaN }, "carrera")).toBe("—");
  });

  it("con datos, el formato no cambia (coma decimal en W/kg)", () => {
    expect(formatZoneRange({ ...vacia, low: 3.8, high: 4.1 }, "ciclismo")).toBe("3,80–4,10 W/kg");
    expect(formatZoneRange({ ...vacia, low: 258, high: 245 }, "carrera")).toBe("4:05–4:18 /km");
  });
});
