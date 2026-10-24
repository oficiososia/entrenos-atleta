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
 * Las 24 filas reales de `zone_definitions`: desde el 21-oct-2026 son las 8
 * zonas de Cejuela, DISTINTAS por deporte (migración
 * `entrenos-online/supabase/migrations/20261021120000_zonas_cejuela_por_deporte.sql`;
 * espejo en código `ZONAS_POR_DEPORTE` de `entrenos-online/lib/zones.ts`).
 * Antes era una sola tabla para los tres (Z4 = 0,94-1,05). Z4 = 0,98-1,02 en
 * los tres: el umbral cae DENTRO de Z4, la zona que cruza el 1.000.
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
const BORDES: Record<DisciplineKind, ReadonlyArray<readonly [number, number]>> = {
  carrera: [[0.6, 0.86], [0.86, 0.9], [0.9, 0.98], [0.98, 1.02], [1.02, 1.11], [1.11, 1.16], [1.16, 1.3], [1.3, 1.6]],
  ciclismo: [[0.6, 0.73], [0.73, 0.78], [0.78, 0.98], [0.98, 1.02], [1.02, 1.23], [1.23, 1.29], [1.29, 1.5], [1.5, 2.0]],
  natacion: [[0.6, 0.82], [0.82, 0.85], [0.85, 0.98], [0.98, 1.02], [1.02, 1.22], [1.22, 1.28], [1.28, 1.38], [1.38, 1.6]],
};
const zoneDefsOf = (discipline: DisciplineKind) =>
  BORDES[discipline].map(([pct_low, pct_high], i) => ({
    zone_code: `Z${i + 1}`,
    label: NOMBRES[i],
    pct_low,
    pct_high,
    order_index: i + 1,
  }));

/** Redondeo a 4 decimales para poder fijar el crudo con `toBe` exacto. */
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

const zonesOf = (discipline: DisciplineKind, threshold: number): ZoneRange[] =>
  computeAthleteZones({
    discipline,
    thresholdPaceSeconds: discipline === "ciclismo" ? null : threshold,
    thresholdCyclingDecimal: discipline === "ciclismo" ? threshold : null,
    definitions: zoneDefsOf(discipline),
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
      "Z1 1:25–1:57 /100m",
      "Z2 1:22–1:25 /100m",
      "Z3 1:11–1:22 /100m",
      "Z4 1:09–1:11 /100m",
      "Z5 0:57–1:09 /100m",
      "Z6 0:55–0:57 /100m",
      "Z7 0:51–0:55 /100m",
      "Z8 0:44–0:51 /100m",
    ]);
  });

  it("fija los segundos crudos de las 8 zonas (low = lento, high = rápido)", () => {
    // 70 / pct, zona a zona. Los formateados de arriba salen de estos números.
    expect(zonesOf("natacion", 70).map((z) => [r4(z.low), r4(z.high)])).toEqual([
      [116.6667, 85.3659], // Z1  70/0.60 · 70/0.82
      [85.3659, 82.3529], // Z2  70/0.82 · 70/0.85
      [82.3529, 71.4286], // Z3  70/0.85 · 70/0.98
      [71.4286, 68.6275], // Z4  70/0.98 · 70/1.02
      [68.6275, 57.377], // Z5  70/1.02 · 70/1.22
      [57.377, 54.6875], // Z6  70/1.22 · 70/1.28
      [54.6875, 50.7246], // Z7  70/1.28 · 70/1.38
      [50.7246, 43.75], // Z8  70/1.38 · 70/1.60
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
    // Y en texto, que es lo que ve el atleta: 1:09 vs 1:22.
    expect(formatZoneRange(z4, "natacion")).toBe("1:09–1:11 /100m");
    expect(formatZoneRange(z2, "natacion")).toBe("1:22–1:25 /100m");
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
      "Z1 2,40–2,92 W/kg",
      "Z2 2,92–3,12 W/kg",
      "Z3 3,12–3,92 W/kg",
      "Z4 3,92–4,08 W/kg",
      "Z5 4,08–4,92 W/kg",
      "Z6 4,92–5,16 W/kg",
      "Z7 5,16–6,00 W/kg",
      "Z8 6,00–8,00 W/kg",
    ]);
  });

  it("fija los W/kg crudos de las 8 zonas", () => {
    expect(zonesOf("ciclismo", 4).map((z) => [r4(z.low), r4(z.high)])).toEqual([
      [2.4, 2.92],
      [2.92, 3.12],
      [3.12, 3.92],
      [3.92, 4.08],
      [4.08, 4.92],
      [4.92, 5.16],
      [5.16, 6],
      [6, 8],
    ]);
  });

  it("el umbral cae dentro de Z4 (4.00 entre 3.92 y 4.08)", () => {
    const z4 = zonesOf("ciclismo", 4)[3];
    expect(z4.low).toBeLessThan(4);
    expect(z4.high).toBeGreaterThan(4);
  });

  it("el modelo es una FRACCIÓN: los mismos % sobre 250 W dan vatios absolutos", () => {
    // `zone_definitions.pct_*` son fracciones del umbral, así que valen en
    // cualquier unidad lineal. El entrenador planifica en W/kg; el atleta lee
    // vatios en su ciclo-computador. Es la MISMA zona, no otro cálculo.
    expect(zonesOf("ciclismo", 250).map((z) => [r4(z.low), r4(z.high)])).toEqual([
      [150, 182.5],
      [182.5, 195],
      [195, 245],
      [245, 255],
      [255, 307.5],
      [307.5, 322.5],
      [322.5, 375],
      [375, 500],
    ]);
  });
});

/* ========================================================================== */
/* 4. CARRERA — ritmo /km                                                     */
/* ========================================================================== */

describe("carrera · umbral 4:00 /km (240 s)", () => {
  it("produce estos 8 rangos exactos en /km", () => {
    expect(rendered("carrera", 240)).toEqual([
      "Z1 4:39–6:40 /km",
      "Z2 4:27–4:39 /km",
      "Z3 4:05–4:27 /km",
      "Z4 3:55–4:05 /km",
      "Z5 3:36–3:55 /km",
      "Z6 3:27–3:36 /km",
      "Z7 3:05–3:27 /km",
      "Z8 2:30–3:05 /km",
    ]);
  });

  it("fija los segundos crudos de las 8 zonas", () => {
    expect(zonesOf("carrera", 240).map((z) => [r4(z.low), r4(z.high)])).toEqual([
      [400, 279.0698],
      [279.0698, 266.6667],
      [266.6667, 244.898],
      [244.898, 235.2941],
      [235.2941, 216.2162],
      [216.2162, 206.8966],
      [206.8966, 184.6154],
      [184.6154, 150],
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
            definitions: zoneDefsOf(discipline),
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
        definitions: zoneDefsOf("ciclismo"),
      }),
    ).toEqual([]);
    expect(
      computeAthleteZones({
        discipline: "natacion",
        thresholdPaceSeconds: null,
        thresholdCyclingDecimal: 4,
        definitions: zoneDefsOf("natacion"),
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
    const shuffled = [...zoneDefsOf("natacion")].reverse();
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

  it("NO es el formatPace de lib/actividades/format: aquel toma m/s", () => {
    // Guardarraíl contra el import equivocado. 4.1 como SEGUNDOS de ritmo es
    // "0:04"; el de la actividad lo leería como 4.1 m/s → ~4:04 /km. Si algún día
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
