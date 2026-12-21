import { readFileSync } from "node:fs";
import path from "node:path";
import { deflateRawSync, gzipSync } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../metrics-sql", () => ({
  getUmbralesPorFecha: vi.fn(async () => () => ({
    ftpWatts: 250,
    thresholdHr: 170,
    maxHr: 190,
    thresholdPaceSPerKm: 270,
    cssSwimSPer100m: 100,
  })),
}));

import { esIdIntervals } from "../fusion";
import { bytesDelFit, fitDelZip, nombreAceptado } from "./desempaquetar";
import { FitNoValido } from "./leer-fit";
import {
  esIdDeSubida,
  esLaMismaSalida,
  FUENTE_SUBIDA,
  guardarSubida,
  huellaDelFit,
  idDeSubida,
  prepararSubida,
} from "./subida";

const fixture = (n: string) => new Uint8Array(readFileSync(path.join(__dirname, "__fixtures__", n)));
const ATLETA = "00000000-0000-4000-8000-000000000001";
const SESION = "11111111-1111-4111-8111-111111111111";

/* ------------------------------------------------ Un Supabase de mentira --- */

type Fila = Record<string, unknown>;
interface Tablas {
  intervals_activities: Fila[];
  intervals_activity_details: Fila[];
  workout_assignments: Fila[];
}

/**
 * Lo justo de PostgREST para este módulo: select con eq/gte/lte/in/limit,
 * maybeSingle, insert y upsert. El emparejado de la base (trigger) se imita al
 * insertar: misma fecha y deporte → la sesión.
 */
function falsoSupabase(t: Tablas) {
  const llamadas: Array<{ tabla: string; op: string; valor?: unknown }> = [];
  function consulta(tabla: keyof Tablas) {
    const filtros: Array<(f: Fila) => boolean> = [];
    let tope = Infinity;
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => {
        // Los filtros por el embebido del plan (microcycles.…) los da por buenos.
        if (!c.includes(".")) filtros.push((f) => f[c] === v);
        return q;
      },
      gte: (c: string, v: string) => (filtros.push((f) => Date.parse(String(f[c])) >= Date.parse(v)), q),
      lte: (c: string, v: string) => (filtros.push((f) => Date.parse(String(f[c])) <= Date.parse(v)), q),
      in: (c: string, v: unknown[]) => (filtros.push((f) => v.includes(f[c])), q),
      limit: (n: number) => ((tope = n), q),
      filas: () => t[tabla].filter((f) => filtros.every((p) => p(f))).slice(0, tope),
      maybeSingle: async () => ({ data: q.filas()[0] ?? null, error: null }),
      then: (ok: (r: { data: Fila[]; error: null }) => unknown) => Promise.resolve({ data: q.filas(), error: null }).then(ok),
    };
    return q;
  }
  const cliente = {
    from: (tabla: keyof Tablas) => ({
      ...consulta(tabla),
      select: () => consulta(tabla),
      insert: async (fila: Fila) => {
        llamadas.push({ tabla, op: "insert", valor: fila });
        const nueva: Fila = { ...fila, start_date_local: `${String(fila.start_date_local)}Z` };
        if (tabla === "intervals_activities" && !nueva.matched_assignment_id) {
          const dia = String(fila.start_date_local).slice(0, 10);
          const s = t.workout_assignments.find((w) => w.scheduled_date === dia && w.deporte === fila.type);
          if (s) nueva.matched_assignment_id = s.id;
        }
        t[tabla].push(nueva);
        return { error: null };
      },
      upsert: async (fila: Fila) => {
        llamadas.push({ tabla, op: "upsert", valor: fila });
        t[tabla].push(fila);
        return { error: null };
      },
    }),
  };
  return { cliente: cliente as never, llamadas };
}

let tablas: Tablas;
beforeEach(() => {
  tablas = {
    intervals_activities: [],
    intervals_activity_details: [],
    workout_assignments: [
      {
        id: SESION,
        scheduled_date: "2026-12-20",
        status: "planned",
        deporte: "Ride",
        workouts: { workout_blocks: { disciplines: { code: "ciclismo" } } },
        workout_sessions: { name: "Series 4×5'", disciplines: { code: "ciclismo" } },
      },
    ],
  };
});

/* ----------------------------------------------------------------- tests --- */

describe("idDeSubida", () => {
  it("pasa por esIdIntervals y no se cruza con los de intervals.icu", () => {
    const id = idDeSubida(Date.parse("2026-12-21T12:00:00Z"), 42);
    expect(id).toMatch(/^i\d{16}$/);
    expect(esIdIntervals(id)).toBe(true);
    expect(esIdDeSubida(id)).toBe(true);
    expect(esIdDeSubida("i123456789")).toBe(false);
    expect(Number.isSafeInteger(Number(id.slice(1)))).toBe(true);
    // Hasta el año 2286 sigue siendo un entero seguro.
    expect(Number.isSafeInteger(Number(idDeSubida(Date.parse("2286-01-01T00:00:00Z"), 99).slice(1)))).toBe(true);
  });
});

describe("esLaMismaSalida", () => {
  const a = { inicioLocal: "2026-12-20T10:00:00", duracionS: 3600 };
  it("misma hora y duración: sí; otra hora u otra duración: no", () => {
    expect(esLaMismaSalida(a, { inicioLocal: "2026-12-20T10:01:00.000Z", duracionS: 3630 })).toBe(true);
    expect(esLaMismaSalida(a, { inicioLocal: "2026-12-20T10:05:00.000Z", duracionS: 3600 })).toBe(false);
    expect(esLaMismaSalida(a, { inicioLocal: "2026-12-20T10:00:00.000Z", duracionS: 1800 })).toBe(false);
  });
});

describe("prepararSubida", () => {
  it("vista previa: lo leído, el TSS y la sesión del día, sin escribir nada", async () => {
    const { cliente, llamadas } = falsoSupabase(tablas);
    const v = await prepararSubida(cliente, ATLETA, fixture("bici-potencia.fit"));
    expect(v.actividad.sportType).toBe("Ride");
    expect("streams" in v.actividad).toBe(false); // los streams no viajan al navegador
    expect(v.carga.basis).toBe("power");
    expect(v.carga.tss).toBeGreaterThan(60);
    expect(v.duplicada).toBeNull();
    expect(v.sesiones).toEqual([{ id: SESION, titulo: "Series 4×5'", disciplina: "ciclismo", ocupada: false }]);
    expect(llamadas).toEqual([]);
  });
});

describe("guardarSubida", () => {
  it("guarda como una de intervals.icu, con su fuente, su carga y sus streams; la base la casa", async () => {
    const { cliente, llamadas } = falsoSupabase(tablas);
    const bytes = fixture("bici-potencia.fit");
    const r = await guardarSubida(cliente, ATLETA, bytes);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(esIdDeSubida(r.id)).toBe(true);
    const fila = llamadas.find((l) => l.op === "insert")!.valor as Fila;
    expect(fila).toMatchObject({
      id: r.id,
      athlete_id: ATLETA,
      source: FUENTE_SUBIDA,
      external_id: huellaDelFit(bytes),
      type: "Ride",
      start_date_local: "2026-12-20T10:00:00",
      moving_time_s: 3600,
      carga_base: "power·streams",
      carga_motivo: null,
    });
    expect(fila.tss).toBe(r.carga.tss);
    expect(fila.manual_pair).toBeUndefined(); // la casa la base, no a mano
    const det = llamadas.find((l) => l.tabla === "intervals_activity_details")!.valor as Fila;
    expect(det.activity_id).toBe(r.id);
    expect((det.streams as { sampled_at_s: number[] }).sampled_at_s.length).toBe(3600);
    expect(r.emparejadaCon?.id).toBe(SESION);
    expect(r.emparejadaCon?.titulo).toBe("Series 4×5'");
  });

  it("el mismo fichero dos veces: la segunda es duplicada y no escribe", async () => {
    const { cliente, llamadas } = falsoSupabase(tablas);
    const bytes = fixture("bici-potencia.fit");
    const r1 = await guardarSubida(cliente, ATLETA, bytes);
    const r2 = await guardarSubida(cliente, ATLETA, bytes);
    expect(r2).toEqual({ ok: false, motivo: "duplicada", id: (r1 as { id: string }).id });
    expect(llamadas.filter((l) => l.op === "insert")).toHaveLength(1);
  });

  it("ya traída de intervals.icu (misma hora y duración): duplicada", async () => {
    tablas.intervals_activities.push({
      id: "i987654321",
      athlete_id: ATLETA,
      source: "GARMIN_CONNECT",
      start_date_local: "2026-12-20T10:00:00+00:00",
      moving_time_s: 3590,
    });
    const { cliente } = falsoSupabase(tablas);
    const v = await prepararSubida(cliente, ATLETA, fixture("bici-potencia.fit"));
    expect(v.duplicada).toEqual({ id: "i987654321", mismoFichero: false });
    const r = await guardarSubida(cliente, ATLETA, fixture("bici-potencia.fit"));
    expect(r).toMatchObject({ ok: false, motivo: "duplicada", id: "i987654321" });
  });

  it("subida desde una sesión de ese día: se casa a mano con ella", async () => {
    const { cliente, llamadas } = falsoSupabase(tablas);
    const r = await guardarSubida(cliente, ATLETA, fixture("bici-potencia.fit"), { asignacionId: SESION });
    expect(r.ok).toBe(true);
    const fila = llamadas.find((l) => l.op === "insert")!.valor as Fila;
    expect(fila).toMatchObject({ matched_assignment_id: SESION, manual_pair: true });
  });

  it("subida desde una sesión de OTRO día: no se fuerza el casado", async () => {
    const { cliente, llamadas } = falsoSupabase(tablas);
    const r = await guardarSubida(cliente, ATLETA, fixture("carrera-pulso.fit"), { asignacionId: SESION });
    expect(r.ok).toBe(true);
    const fila = llamadas.find((l) => l.op === "insert")!.valor as Fila;
    expect(fila.manual_pair).toBeUndefined();
  });
});

describe("desempaquetar", () => {
  /** Un ZIP de verdad con un fichero, escrito a mano (deflate). */
  function zipCon(nombre: string, datos: Uint8Array): Uint8Array {
    const n = new TextEncoder().encode(nombre);
    const comp = deflateRawSync(datos);
    const local = new Uint8Array(30 + n.length + comp.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, 8, true);
    lv.setUint32(18, comp.length, true);
    lv.setUint32(22, datos.length, true);
    lv.setUint16(26, n.length, true);
    local.set(n, 30);
    local.set(comp, 30 + n.length);
    const central = new Uint8Array(46 + n.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, 8, true);
    cv.setUint32(20, comp.length, true);
    cv.setUint32(24, datos.length, true);
    cv.setUint16(28, n.length, true);
    cv.setUint32(42, 0, true);
    central.set(n, 46);
    const fin = new Uint8Array(22);
    const fv = new DataView(fin.buffer);
    fv.setUint32(0, 0x06054b50, true);
    fv.setUint16(8, 1, true);
    fv.setUint16(10, 1, true);
    fv.setUint32(12, central.length, true);
    fv.setUint32(16, local.length, true);
    const out = new Uint8Array(local.length + central.length + fin.length);
    out.set(local, 0);
    out.set(central, local.length);
    out.set(fin, local.length + central.length);
    return out;
  }

  it("el .zip de Garmin Connect, un .fit.gz y un .fit dan los mismos bytes", () => {
    const fit = fixture("carrera-pulso.fit");
    expect(bytesDelFit(zipCon("21734567890_ACTIVITY.fit", fit))).toEqual(fit);
    expect(bytesDelFit(new Uint8Array(gzipSync(fit)))).toEqual(fit);
    expect(bytesDelFit(fit)).toBe(fit);
  });

  it("un zip sin .fit dentro no vale", () => {
    expect(() => fitDelZip(zipCon("leeme.txt", new TextEncoder().encode("hola")))).toThrow(FitNoValido);
  });

  it("nombres aceptados", () => {
    expect(nombreAceptado("Carrera.FIT")).toBe(true);
    expect(nombreAceptado("21734567890.zip")).toBe(true);
    expect(nombreAceptado("a.fit.gz")).toBe(true);
    expect(nombreAceptado("ruta.gpx")).toBe(false);
  });
});
