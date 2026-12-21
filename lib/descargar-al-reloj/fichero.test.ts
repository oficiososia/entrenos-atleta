// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { Decoder, Stream } from "@garmin/fitsdk";

import { parseWorkoutDescription } from "@/lib/workouts/parser";
import type { WorkoutStructure } from "@/lib/workouts/structure";
import { computeAthleteZones, ZONAS_POR_DEPORTE } from "@/lib/zones";

import { ficheroDelReloj } from "./fichero";
import { formatosParaElReloj, motivoEnPantalla } from "./disponible";
import { SIN_UMBRALES, type UmbralesDelReloj } from "./objetivos";

/* -------------------------------------------------------------------------- */
/* Material REAL: celdas de su catálogo, leídas con el MISMO parser que usa el  */
/* entrenador para guardar `workouts.structure` (lib/workouts/parser.ts, espejo) */
/* -------------------------------------------------------------------------- */

/** Su celda de carrera Z6 (`workouts` #1364). */
const CARRERA = "3x(2x30\"Z6 r=45\")R=3’Z1";
/** Bici en cuesta (`workouts` #1291). */
const BICI = "10x2' PZ5 cuesta 5%. R':2' activo";
/** Nado b124 v4 (`workouts` #596). */
const NADO = "2x(3x200Z6 r=100Z1 + 3x100 C/1'45)200Z1";

function estructura(texto: string, d: "carrera" | "ciclismo" | "natacion"): WorkoutStructure {
  const r = parseWorkoutDescription(texto, d);
  if (!r.structure) throw new Error(`no se leyó ${texto}`);
  return r.structure;
}

/** Un atleta tipo: 4:30/km, CSS 1:45/100 m, FTP 250 W, pulso de umbral 170. */
function defs(kind: "carrera" | "ciclismo" | "natacion") {
  return ZONAS_POR_DEPORTE[kind].map((z) => ({ ...z }));
}
const UMBRALES: UmbralesDelReloj = {
  zonas: {
    carrera: computeAthleteZones({ discipline: "carrera", thresholdPaceSeconds: 270, definitions: defs("carrera") }),
    natacion: computeAthleteZones({ discipline: "natacion", thresholdPaceSeconds: 105, definitions: defs("natacion") }),
    ciclismo: computeAthleteZones({ discipline: "ciclismo", thresholdCyclingWatts: 250, definitions: defs("ciclismo") }),
  },
  ftpWatts: 250,
  ritmoUmbralSPorKm: 270,
  cssSPor100m: 105,
  fcUmbral: 170,
};

const AHORA = new Date("2026-12-21T08:00:00Z");

/** Lee el .FIT con el decodificador oficial. LANZA si no es un FIT íntegro (CRC incluido). */
function leerFit(bytes: Uint8Array) {
  const stream = Stream.fromByteArray(Array.from(bytes));
  if (!Decoder.isFIT(stream)) throw new Error("no es un FIT");
  const dec = new Decoder(stream);
  if (!dec.checkIntegrity()) throw new Error("FIT con CRC roto");
  const { messages, errors } = dec.read();
  if (errors.length) throw new Error(String(errors[0]));
  return messages as {
    fileIdMesgs: Array<Record<string, unknown>>;
    workoutMesgs: Array<Record<string, unknown>>;
    workoutStepMesgs: Array<Record<string, unknown>>;
  };
}

function fit(texto: string, d: "carrera" | "ciclismo" | "natacion", u = UMBRALES, piscina?: number) {
  const structure = estructura(texto, d);
  if (piscina) structure.pool_length_m = piscina;
  const f = ficheroDelReloj({
    formato: "fit",
    titulo: "Series",
    fecha: "2026-12-22",
    descripcion: texto,
    discipline_code: d,
    structure,
    strength: [],
    umbrales: u,
    ahora: AHORA,
  });
  if (!f) throw new Error("sin fichero");
  return { f, m: leerFit(f.bytes) };
}

/* -------------------------------------------------------------------------- */

describe(".FIT de carrera (#1364): 3x(2x30\"Z6 r=45\")R=3’Z1", () => {
  const { f, m } = fit(CARRERA, "carrera");

  it("es un FIT de entreno íntegro, de carrera, con nombre de fichero", () => {
    expect(f.nombre).toBe("2026-12-22-series.fit");
    expect(m.fileIdMesgs[0]).toMatchObject({ type: "workout", manufacturer: "development" });
    expect(m.workoutMesgs[0]).toMatchObject({ wktName: "Series", sport: "running", numValidSteps: 6 });
  });

  it("la repetición de dentro se despliega y la de fuera queda como «repite 3 veces»", () => {
    const s = m.workoutStepMesgs;
    expect(s.map((p) => p.durationType)).toEqual(["time", "time", "time", "time", "time", "repeatUntilStepsCmplt"]);
    expect(s.slice(0, 5).map((p) => p.durationTime)).toEqual([30, 45, 30, 45, 180]);
    expect(s[5]).toMatchObject({ durationStep: 0, repeatSteps: 3 });
    expect(s.slice(0, 5).map((p) => p.intensity)).toEqual(["active", "rest", "active", "rest", "rest"]);
  });

  it("el Z6 lleva SU ritmo: 1,11-1,16 de 4:30/km, en m/s", () => {
    const z6 = m.workoutStepMesgs[0]!;
    expect(z6.wktStepName).toBe("Z6");
    expect(z6.targetType).toBe("speed");
    // ritmo = 270/1,11 … 270/1,16 s/km → velocidad = 1000/ritmo.
    expect(z6.customTargetSpeedLow).toBeCloseTo((1000 * 1.11) / 270, 2);
    expect(z6.customTargetSpeedHigh).toBeCloseTo((1000 * 1.16) / 270, 2);
  });

  it("un descanso sin zona va abierto de objetivo; el R=3’Z1, con el ritmo de Z1", () => {
    expect(m.workoutStepMesgs[1]!.targetType).toBe("open");
    const z1 = m.workoutStepMesgs[4]!;
    expect(z1.targetType).toBe("speed");
    expect(z1.customTargetSpeedLow).toBeCloseTo((1000 * 0.6) / 270, 2);
  });

  it("sin umbral de carrera, los pasos salen igual pero sin objetivo (no se inventa un ritmo)", () => {
    const sin = fit(CARRERA, "carrera", SIN_UMBRALES).m.workoutStepMesgs;
    expect(sin[0]).toMatchObject({ wktStepName: "Z6", targetType: "open", durationTime: 30 });
  });
});

describe(".FIT de bici (#1291): 10x2' PZ5 cuesta 5%. R':2' activo", () => {
  const { m } = fit(BICI, "ciclismo");

  it("10 × (2' de trabajo + 2' de recuperación)", () => {
    const s = m.workoutStepMesgs;
    expect(m.workoutMesgs[0]).toMatchObject({ sport: "cycling", numValidSteps: 3 });
    expect(s.map((p) => p.durationTime ?? null)).toEqual([120, 120, null]);
    expect(s[2]).toMatchObject({ durationStep: 0, repeatSteps: 10 });
  });

  it("la PZ5 en SUS vatios (1,02-1,23 × 250 W) y la cuesta en las notas", () => {
    const pz5 = m.workoutStepMesgs[0]!;
    expect(pz5.targetType).toBe("power");
    // El protocolo guarda W + 1000 (por debajo de 1000 serían % del FTP del reloj).
    expect(Number(pz5.customTargetPowerLow) - 1000).toBe(Math.round(1.02 * 250));
    expect(Number(pz5.customTargetPowerHigh) - 1000).toBe(Math.round(1.23 * 250));
    expect(pz5.notes).toBe("cuesta 5%");
    expect(m.workoutStepMesgs[1]!.notes).toBe("activo");
  });
});

describe(".FIT de natación (#596): 2x(3x200Z6 r=100Z1 + 3x100 C/1'45)200Z1", () => {
  const { m } = fit(NADO, "natacion", UMBRALES, 25);

  it("piscina de 25 m, natación en piscina", () => {
    expect(m.workoutMesgs[0]).toMatchObject({ sport: "swimming", subSport: "lapSwimming", poolLength: 25, poolLengthUnit: "metric" });
  });

  it("pasos por DISTANCIA, con el 100Z1 como nado suave y la salida en las notas", () => {
    const s = m.workoutStepMesgs;
    const sin = s.slice(0, -1);
    // 3 × (200 + 100) + 3 × 100 + 200 = 10 pasos, y el «2 veces».
    expect(sin.map((p) => p.durationDistance)).toEqual([200, 100, 200, 100, 200, 100, 100, 100, 100, 200]);
    expect(sin.map((p) => p.intensity)).toEqual([
      "active", "recovery", "active", "recovery", "active", "recovery", "active", "active", "active", "recovery",
    ]);
    expect(s.at(-1)).toMatchObject({ durationStep: 0, repeatSteps: 2 });
    expect(s[6]!.notes).toBe("salida cada 1:45");
  });

  it("el Z6 con SU ritmo de CSS (1:45/100 m) en m/s; los 100 sin zona, abiertos", () => {
    const z6 = m.workoutStepMesgs[0]!;
    expect(z6.targetType).toBe("speed");
    expect(z6.customTargetSpeedLow).toBeCloseTo((100 * ZONAS_POR_DEPORTE.natacion[5]!.pct_low) / 105, 2);
    expect(m.workoutStepMesgs[6]!.targetType).toBe("open");
  });
});

describe("pulso: solo con % del umbral y pulso de umbral", () => {
  it("un paso «al 85-90 % del pulso de umbral» → 145-153 lpm (lpm + 100 en el fichero)", () => {
    const structure: WorkoutStructure = {
      version: 1,
      steps: [{ type: "interval", duration_s: 1200, target: { zone: "Z2", metric: "hr", pct_low: 85, pct_high: 90 } }],
    };
    const f = ficheroDelReloj({
      formato: "fit", titulo: "Rodaje", fecha: "2026-12-22", descripcion: "", discipline_code: "carrera",
      structure, strength: [], umbrales: UMBRALES, ahora: AHORA,
    })!;
    const p = leerFit(f.bytes).workoutStepMesgs[0]!;
    expect(p.targetType).toBe("heartRate");
    expect(Number(p.customTargetHeartRateLow) - 100).toBe(Math.round(0.85 * 170));
    expect(Number(p.customTargetHeartRateHigh) - 100).toBe(Math.round(0.9 * 170));
  });
});

describe(".ZWO de bici (#1291)", () => {
  const structure = estructura(BICI, "ciclismo");
  const zwo = (u: UmbralesDelReloj) =>
    ficheroDelReloj({
      formato: "zwo", titulo: "Cuestas", fecha: "2026-12-22", descripcion: BICI, discipline_code: "ciclismo",
      structure, strength: [], umbrales: u,
    })!;

  function leer(bytes: Uint8Array) {
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(bytes), "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("XML mal formado");
    return doc;
  }

  it("XML bien formado, de bici, con su notación de descripción", () => {
    const f = zwo(UMBRALES);
    expect(f.nombre).toBe("2026-12-22-cuestas.zwo");
    const doc = leer(f.bytes);
    expect(doc.querySelector("sportType")?.textContent).toBe("bike");
    expect(doc.querySelector("description")?.textContent).toBe(BICI);
  });

  it("10 × 2' on / 2' off, con la PZ5 en el centro de su zona en % del FTP", () => {
    const b = leer(zwo(UMBRALES).bytes).querySelector("IntervalsT")!;
    expect(b.getAttribute("Repeat")).toBe("10");
    expect(b.getAttribute("OnDuration")).toBe("120");
    expect(b.getAttribute("OffDuration")).toBe("120");
    expect(Number(b.getAttribute("OnPower"))).toBeCloseTo((1.02 + 1.23) / 2, 3);
  });

  it("una zona RETOCADA por su entrenador manda: Z5 a 270-300 W con FTP 250 → 1,14 de centro", () => {
    const zonas = UMBRALES.zonas.ciclismo!.map((z) => (z.zoneCode === "Z5" ? { ...z, low: 270, high: 300 } : z));
    const b = leer(zwo({ ...UMBRALES, zonas: { ...UMBRALES.zonas, ciclismo: zonas } }).bytes).querySelector("IntervalsT")!;
    expect(Number(b.getAttribute("OnPower"))).toBeCloseTo(1.14, 3);
  });
});

describe("qué se ofrece", () => {
  const s = (o: Partial<Parameters<typeof formatosParaElReloj>[0]>) =>
    formatosParaElReloj({ discipline_code: "carrera", structure: { steps: [{ type: "interval", duration_s: 60 }] }, strength: [], ...o });

  it("bici: .FIT y .ZWO; carrera y natación: solo .FIT", () => {
    expect(s({ discipline_code: "ciclismo" })).toEqual({ ok: true, formatos: ["fit", "zwo"] });
    expect(s({ discipline_code: "carrera" })).toEqual({ ok: true, formatos: ["fit"] });
    expect(s({ discipline_code: "natacion" })).toEqual({ ok: true, formatos: ["fit"] });
  });

  it("fuerza no se exporta y no dice nada; el texto libre sí lo dice en una línea", () => {
    expect(s({ strength: [{}] })).toEqual({ ok: false, motivo: "fuerza" });
    expect(motivoEnPantalla("fuerza")).toBeNull();
    expect(s({ structure: null })).toEqual({ ok: false, motivo: "texto-libre" });
    expect(motivoEnPantalla("texto-libre")).toMatch(/texto libre/);
  });

  it("no sirve un formato que no se ofrece (un .ZWO de carrera)", () => {
    expect(
      ficheroDelReloj({
        formato: "zwo", titulo: "x", fecha: "2026-12-22", descripcion: "", discipline_code: "carrera",
        structure: estructura(CARRERA, "carrera"), strength: [], umbrales: UMBRALES,
      }),
    ).toBeNull();
  });
});
