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

import { describe, expect, it, vi } from "vitest";

import { formatZoneRange } from "@/lib/zones";
import {
  buildAthleteZones,
  getAthleteZones,
  type AthleteThresholdInput,
  type ZoneDefinitionRow,
  type ZoneOverrideRow,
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
    // Coma decimal (es-ES) desde el arreglo de formato profesional del
    // 2026-08-28 en `lib/zones.ts` — el valor no cambió, solo el separador.
    expect(formatZoneRange(zones.ciclismo.zones[3], "ciclismo")).toBe(
      "3,36–3,75 W/kg",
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

/* ==========================================================================
 * OVERRIDES DEL ENTRENADOR (`athlete_zone_overrides`)
 *
 * El valor que el coach retoca a mano MANDA sobre el calculado. Lo que se fija
 * aquí no es la aritmética (eso ya está arriba) sino las tres cosas que se
 * rompen en silencio:
 *   1. que el override gane Y quede MARCADO (si no, la UI miente sin saberlo),
 *   2. que el merge sea CAMPO A CAMPO (un `low` suelto no puede borrar el
 *      `high` calculado — las dos columnas son nullable por separado),
 *   3. que SIN overrides la salida sea la de siempre, byte a byte: es el
 *      estado real mientras la policy de lectura no esté aplicada.
 * ========================================================================== */

const buildWith = (
  thresholds: Partial<AthleteThresholdInput>,
  overrides: ZoneOverrideRow[],
) =>
  Object.fromEntries(
    buildAthleteZones({
      thresholds: { ...EMPTY, ...thresholds },
      definitions: DEFINITIONS,
      overrides,
    }).map((d) => [d.disciplineKind, d]),
  );

describe("overrides del entrenador", () => {
  const THRESHOLDS = {
    cssSwimSPer100m: 70,
    thresholdPaceSPerKm: 240,
    ftpWatts: 250,
    bodyWeightKg: 70,
  };

  it("una zona con override sale con el valor del COACH, no con el calculado", () => {
    // Natación Z2: calculada = 70/0.75 … 70/0.85 = 93.33 … 82.35 seg.
    const z = buildWith(THRESHOLDS, [
      { discipline_id: 1, zone_code: "Z2", low_value: 100, high_value: 90 },
    ]).natacion;

    expect(z.zones[1].zoneCode).toBe("Z2");
    expect(z.zones[1].low).toBe(100);
    expect(z.zones[1].high).toBe(90);
  });

  it("y queda MARCADA como override, para que la UI pueda ser honesta", () => {
    const z = buildWith(THRESHOLDS, [
      { discipline_id: 1, zone_code: "Z2", low_value: 100, high_value: 90 },
    ]).natacion;

    expect(z.zones[1].source).toBe("override");
  });

  it("las zonas SIN override siguen calculadas y sin marca de origen", () => {
    const z = buildWith(THRESHOLDS, [
      { discipline_id: 1, zone_code: "Z2", low_value: 100, high_value: 90 },
    ]).natacion;

    // Z4 (índice 3) no se tocó: mismo rango que sin overrides, y `source`
    // ausente. `undefined` es el contrato de "calculada".
    expect(formatZoneRange(z.zones[3], "natacion")).toBe("1:07–1:14 /100m");
    expect(z.zones[3].source).toBeUndefined();
  });

  it("el override de una disciplina NO se cuela en otra (misma zone_code)", () => {
    // El índice de overrides es (discipline_id, zone_code) — la PK de la tabla.
    // Con solo `zone_code` se pintaría el ritmo de nado en la carrera.
    const z = buildWith(THRESHOLDS, [
      { discipline_id: 1, zone_code: "Z2", low_value: 100, high_value: 90 },
    ]);
    expect(z.carrera.zones[1].source).toBeUndefined();
    expect(z.carrera.zones[1].low).toBeCloseTo(240 / 0.75, 6);
  });

  it("ciclismo: el override está en W/kg → manda en `zones`…", () => {
    // Evidencia de la unidad: `upsertZoneOverride` (repo coach) documenta
    // "Ciclismo (2): low/high en W/kg" y su formulario valida "decimales en
    // W/kg, p.ej. 3.80".
    const bici = buildWith(THRESHOLDS, [
      { discipline_id: 2, zone_code: "Z4", low_value: 3.4, high_value: 3.9 },
    ]).ciclismo;

    expect(bici.zones[3].low).toBe(3.4);
    expect(bici.zones[3].high).toBe(3.9);
    expect(bici.zones[3].source).toBe("override");
  });

  it("…y NO toca los vatios absolutos, que el coach nunca escribió", () => {
    // `wattZones` se queda calculada desde el FTP. Convertir 3.40 W/kg × peso
    // sería inventar un número. Limitación declarada, fijada aquí.
    const bici = buildWith(THRESHOLDS, [
      { discipline_id: 2, zone_code: "Z4", low_value: 3.4, high_value: 3.9 },
    ]).ciclismo;

    expect(bici.wattZones[3].low).toBe(235); // 250 × 0.94
    expect(bici.wattZones[3].high).toBe(262.5); // 250 × 1.05
    expect(bici.wattZones[3].source).toBeUndefined();
  });

  it("override PARCIAL (solo low): no pisa el high calculado", () => {
    const z = buildWith(THRESHOLDS, [
      { discipline_id: 1, zone_code: "Z4", low_value: 80, high_value: null },
    ]).natacion;

    expect(z.zones[3].low).toBe(80);
    expect(z.zones[3].high).toBeCloseTo(70 / 1.05, 6); // el calculado, intacto
    expect(z.zones[3].source).toBe("override");
  });

  it("override PARCIAL (solo high): simétrico", () => {
    const z = buildWith(THRESHOLDS, [
      { discipline_id: 1, zone_code: "Z4", low_value: null, high_value: 60 },
    ]).natacion;

    expect(z.zones[3].low).toBeCloseTo(70 / 0.94, 6);
    expect(z.zones[3].high).toBe(60);
  });

  it("una fila con AMBOS extremos a null se ignora: no marca nada", () => {
    // Marcarla como override sería mentir: el rango sigue siendo el calculado.
    const z = buildWith(THRESHOLDS, [
      { discipline_id: 1, zone_code: "Z4", low_value: null, high_value: null },
    ]).natacion;

    expect(z.zones[3].source).toBeUndefined();
    expect(formatZoneRange(z.zones[3], "natacion")).toBe("1:07–1:14 /100m");
  });

  it("sin umbral no hay rango sobre el que mergear: el override no inventa zonas", () => {
    const z = buildWith({}, [
      { discipline_id: 1, zone_code: "Z4", low_value: 80, high_value: 60 },
    ]).natacion;

    expect(z.zones).toEqual([]);
  });

  it("CERO overrides (migración sin aplicar) → salida IDÉNTICA a la de siempre", () => {
    // Este es el contrato de degradación: mientras la policy de lectura no
    // esté en la BD, la consulta devuelve [] por RLS y aquí no cambia NADA.
    const sinOverrides = buildAthleteZones({
      thresholds: { ...EMPTY, ...THRESHOLDS },
      definitions: DEFINITIONS,
    });
    const conArrayVacio = buildAthleteZones({
      thresholds: { ...EMPTY, ...THRESHOLDS },
      definitions: DEFINITIONS,
      overrides: [],
    });

    expect(conArrayVacio).toEqual(sinOverrides);
    // Y ninguna zona lleva marca de origen: todas calculadas.
    for (const d of conArrayVacio) {
      for (const z of [...d.zones, ...d.wattZones]) {
        expect(z.source).toBeUndefined();
      }
    }
  });
});

/* ==========================================================================
 * getAthleteZones: la capa de consulta y su degradación
 * ========================================================================== */

type QueryResult = { data: unknown; error: unknown };

/** Builder mínimo tipo PostgREST: `.select().order().eq()` y awaitable. */
function fakeQuery(result: QueryResult) {
  const builder = {
    select: () => builder,
    order: () => builder,
    eq: () => builder,
    then: (
      onOk: (v: QueryResult) => unknown,
      onErr?: (e: unknown) => unknown,
    ) => Promise.resolve(result).then(onOk, onErr),
  };
  return builder;
}

const DEF_ROWS = DEFINITIONS.map((d) => ({ ...d }));

/** Cliente falso: solo sabe responder a las dos tablas que se consultan. */
function fakeClient(overrides: QueryResult | (() => never)) {
  return {
    from(table: string) {
      if (table === "zone_definitions") {
        return fakeQuery({ data: DEF_ROWS, error: null });
      }
      if (table === "athlete_zone_overrides") {
        if (typeof overrides === "function") return overrides();
        return fakeQuery(overrides);
      }
      throw new Error(`tabla inesperada: ${table}`);
    },
  } as unknown as Parameters<typeof getAthleteZones>[0];
}

const THRESHOLDS_Q: AthleteThresholdInput = {
  ...EMPTY,
  cssSwimSPer100m: 70,
};

describe("getAthleteZones: degradación de los overrides", () => {
  it("aplica los overrides que devuelve la BD", async () => {
    const out = await getAthleteZones(
      fakeClient({
        data: [
          { discipline_id: 1, zone_code: "Z4", low_value: 80, high_value: 60 },
        ],
        error: null,
      }),
      THRESHOLDS_Q,
    );

    const nado = out.find((d) => d.disciplineKind === "natacion")!;
    expect(nado.zones[3].low).toBe(80);
    expect(nado.zones[3].source).toBe("override");
  });

  it("CERO filas (policy sin aplicar) → todo calculado, sin ruido", async () => {
    const out = await getAthleteZones(
      fakeClient({ data: [], error: null }),
      THRESHOLDS_Q,
    );

    const nado = out.find((d) => d.disciplineKind === "natacion")!;
    expect(formatZoneRange(nado.zones[3], "natacion")).toBe("1:07–1:14 /100m");
    expect(nado.zones[3].source).toBeUndefined();
    // Y es exactamente lo que produce el núcleo puro sin overrides.
    expect(out).toEqual(
      buildAthleteZones({ thresholds: THRESHOLDS_Q, definitions: DEFINITIONS }),
    );
  });

  it("ERROR en la consulta de overrides → cae a calculado, no lanza", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const out = await getAthleteZones(
        fakeClient({
          data: null,
          error: { message: 'permission denied for table', code: "42501" },
        }),
        THRESHOLDS_Q,
      );

      expect(out).toEqual(
        buildAthleteZones({
          thresholds: THRESHOLDS_Q,
          definitions: DEFINITIONS,
        }),
      );
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it("EXCEPCIÓN cruda del cliente (tabla inexistente) → tampoco revienta", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const out = await getAthleteZones(
        fakeClient(() => {
          throw new Error("relation athlete_zone_overrides does not exist");
        }),
        THRESHOLDS_Q,
      );

      expect(out).toEqual(
        buildAthleteZones({
          thresholds: THRESHOLDS_Q,
          definitions: DEFINITIONS,
        }),
      );
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});
