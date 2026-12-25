import { describe, expect, it } from "vitest";

import type { StrengthItem } from "@/lib/athlete/strength";

import { planDeLaSesion, seriesEnOrden, ultimaCargaPorEjercicio } from "./plan";
import {
  deserializar,
  estadoInicial,
  registrar,
  serializar,
  type Accion,
  type EstadoDeFuerza,
} from "./registro";
import { filasParaGuardar, resumenDeLaSesion, resumenEnTexto } from "./resumen";
import {
  empezarDescanso,
  formatoReloj,
  fraccionRestante,
  haAcabado,
  restanteS,
  sumarAlDescanso,
} from "./temporizador";

function linea(p: Partial<StrengthItem> & Pick<StrengthItem, "ord" | "name">): StrengthItem {
  return {
    id: p.ord * 10,
    exercise_id: p.ord,
    regimen: "reps",
    sets: 3,
    reps: 8,
    duration_s: null,
    pct_1rm: null,
    rest_s: 60,
    principal: false,
    note: null,
    ...p,
  };
}

/** La sesión del mockup: sentadilla al 80 %, búlgara sin %, plancha por tiempo. */
const ITEMS: StrengthItem[] = [
  linea({ ord: 3, name: "Plancha lateral", regimen: "tiempo", sets: 2, reps: null, duration_s: 30, rest_s: 0 }),
  linea({ ord: 1, name: "Sentadilla", regimen: "carga", sets: 2, reps: 5, pct_1rm: 80, rest_s: 150, principal: true }),
  linea({ ord: 2, name: "Sentadilla búlgara", sets: 1, reps: 8, rest_s: 60 }),
];

const T0 = Date.UTC(2026, 11, 20, 18, 0, 0);

function correr(plan: ReturnType<typeof planDeLaSesion>, acciones: Accion[]): EstadoDeFuerza {
  return acciones.reduce((e, a) => registrar(plan, e, a), estadoInicial(plan));
}

describe("lectura de la sesión de fuerza (plan)", () => {
  it("ordena por `ord` y despliega cada línea en sus series", () => {
    const plan = planDeLaSesion(ITEMS);
    expect(plan.ejercicios.map((e) => e.nombre)).toEqual(["Sentadilla", "Sentadilla búlgara", "Plancha lateral"]);
    expect(plan.totalSeries).toBe(5);
    expect(seriesEnOrden(plan)).toEqual([
      { ejercicio: 0, numero: 1 },
      { ejercicio: 0, numero: 2 },
      { ejercicio: 1, numero: 1 },
      { ejercicio: 2, numero: 1 },
      { ejercicio: 2, numero: 2 },
    ]);
  });

  it("enseña el % 1RM tal cual, sin convertirlo a kg (no hay 1RM)", () => {
    const [sentadilla, bulgara, plancha] = planDeLaSesion(ITEMS).ejercicios;
    expect(sentadilla).toMatchObject({ dosis: "2 × 5", carga: "80 % 1RM", descanso: "2m30", llevaKg: true, ultimaKg: null });
    expect(bulgara).toMatchObject({ dosis: "1 × 8", carga: null, llevaKg: false });
    expect(plancha).toMatchObject({ dosis: "2 × 30s", repsPauta: null, segundosPauta: 30, llevaKg: false });
  });

  it("cuelga «la última vez» por ejercicio y entonces pide kg aunque no haya %", () => {
    const plan = planDeLaSesion(ITEMS, new Map([[1, 70], [2, 12]]));
    expect(plan.ejercicios[0]!.ultimaKg).toBe(70);
    expect(plan.ejercicios[1]).toMatchObject({ ultimaKg: 12, llevaKg: true });
  });

  it("la última vez son los kg más altos del día más reciente", () => {
    const m = ultimaCargaPorEjercicio([
      { load_kg: 65, done_at: "2026-12-10T18:00:00Z", strength_session_items: { exercise_id: 1 } },
      { load_kg: "70.00", done_at: "2026-12-17T18:00:00Z", strength_session_items: { exercise_id: 1 } },
      { load_kg: "67.5", done_at: "2026-12-17T18:10:00Z", strength_session_items: { exercise_id: 1 } },
      { load_kg: null, done_at: "2026-12-18T18:10:00Z", strength_session_items: { exercise_id: 1 } },
      { load_kg: 12, done_at: "2026-12-17T18:20:00Z", strength_session_items: { exercise_id: 2 } },
      { load_kg: 10, done_at: "2026-12-17T18:20:00Z", strength_session_items: null },
    ]);
    expect([...m]).toEqual([[1, 70], [2, 12]]);
  });
});

describe("registro de series", () => {
  const plan = planDeLaSesion(ITEMS, new Map([[1, 70]]));

  it("empieza por la primera serie con lo pautado y los kg de la última vez", () => {
    const e = correr(plan, [{ tipo: "empezar", now: T0 }]);
    expect(e).toMatchObject({ fase: "serie", ejercicio: 0, numero: 1, empezadoEn: T0 });
    expect(e.borrador).toEqual({ reps: 5, kg: 70, segundos: null });
  });

  it("apunta lo que hizo de verdad y pasa al descanso de su línea", () => {
    const e = correr(plan, [
      { tipo: "empezar", now: T0 },
      { tipo: "ajustar", campo: "kg", delta: 2.5 },
      { tipo: "ajustar", campo: "reps", delta: -1 },
      { tipo: "serieHecha", now: T0 + 60_000 },
    ]);
    expect(e.hechas["0:1"]).toEqual({ reps: 4, kg: 72.5, segundos: null, hechaEn: T0 + 60_000 });
    expect(e).toMatchObject({ fase: "descanso", ejercicio: 0, numero: 2 });
    expect(e.descanso).toEqual({ empiezaEn: T0 + 60_000, totalS: 150 });
    // La serie siguiente arranca con lo pautado y los kg de la anterior.
    expect(e.borrador).toEqual({ reps: 5, kg: 72.5, segundos: null });
  });

  it("sin kg de referencia deja el campo vacío; + lo empieza en 2,5", () => {
    const sinUltima = planDeLaSesion(ITEMS);
    let e = correr(sinUltima, [{ tipo: "empezar", now: T0 }]);
    expect(e.borrador.kg).toBeNull();
    e = registrar(sinUltima, e, { tipo: "ajustar", campo: "kg", delta: -2.5 });
    expect(e.borrador.kg).toBeNull();
    e = registrar(sinUltima, e, { tipo: "ajustar", campo: "kg", delta: 2.5 });
    expect(e.borrador.kg).toBe(2.5);
    e = registrar(sinUltima, e, { tipo: "fijar", campo: "kg", valor: 61.234 });
    expect(e.borrador.kg).toBe(61.23);
    e = registrar(sinUltima, e, { tipo: "ajustar", campo: "reps", delta: -50 });
    expect(e.borrador.reps).toBe(0);
  });

  it("un peso de 0 es «sin apuntar»: ni el «−» ni un 0 escrito guardan 0 kg", () => {
    const sinUltima = planDeLaSesion(ITEMS);
    let e = correr(sinUltima, [{ tipo: "empezar", now: T0 }]);
    e = registrar(sinUltima, e, { tipo: "ajustar", campo: "kg", delta: 2.5 });
    e = registrar(sinUltima, e, { tipo: "ajustar", campo: "kg", delta: -2.5 });
    expect(e.borrador.kg).toBeNull();
    e = registrar(sinUltima, e, { tipo: "fijar", campo: "kg", valor: 0 });
    expect(e.borrador.kg).toBeNull();
    e = registrar(sinUltima, e, { tipo: "serieHecha", now: T0 + 1000 });
    expect(e.hechas["0:1"]).toMatchObject({ reps: 5, kg: null });
    // Un 0 que venga de un estado guardado antes de esta regla tampoco se escribe.
    const viejo = { ...e, hechas: { "0:1": { ...e.hechas["0:1"]!, kg: 0 } } };
    expect(filasParaGuardar(sinUltima, viejo)[0]).toMatchObject({ load_kg: null });
  });

  it("una línea sin descanso pasa directamente a la siguiente serie", () => {
    const e = correr(plan, [
      { tipo: "empezar", now: T0 },
      { tipo: "irASerie", ejercicio: 2, numero: 1 },
      { tipo: "serieHecha", now: T0 + 1000 },
    ]);
    expect(e.hechas["2:1"]).toMatchObject({ reps: null, kg: null, segundos: 30 });
    expect(e).toMatchObject({ fase: "serie", ejercicio: 2, numero: 2, descanso: null });
  });

  it("tras la última serie va al resumen", () => {
    const e = correr(plan, [
      { tipo: "empezar", now: T0 },
      { tipo: "serieHecha", now: T0 + 1 },
      { tipo: "terminarDescanso" },
      { tipo: "serieHecha", now: T0 + 2 },
      { tipo: "terminarDescanso" },
      { tipo: "serieHecha", now: T0 + 3 },
      { tipo: "terminarDescanso" },
      { tipo: "serieHecha", now: T0 + 4 },
      { tipo: "serieHecha", now: T0 + 5 },
    ]);
    expect(e).toMatchObject({ fase: "resumen", terminadoEn: T0 + 5 });
    expect(Object.keys(e.hechas)).toHaveLength(5);
  });

  it("saltar un ejercicio no apunta sus series y sigue por el siguiente", () => {
    const e = correr(plan, [
      { tipo: "empezar", now: T0 },
      { tipo: "serieHecha", now: T0 + 1 },
      { tipo: "saltarEjercicio", now: T0 + 2 },
    ]);
    expect(e).toMatchObject({ fase: "serie", ejercicio: 1, numero: 1, saltados: [0], descanso: null });
    expect(Object.keys(e.hechas)).toEqual(["0:1"]);
  });

  it("vuelve a una serie hecha para corregirla", () => {
    let e = correr(plan, [
      { tipo: "empezar", now: T0 },
      { tipo: "serieHecha", now: T0 + 1 },
      { tipo: "irASerie", ejercicio: 0, numero: 1 },
    ]);
    expect(e.borrador).toEqual({ reps: 5, kg: 70, segundos: null });
    e = registrar(plan, e, { tipo: "fijar", campo: "reps", valor: 3 });
    e = registrar(plan, e, { tipo: "serieHecha", now: T0 + 9 });
    expect(e.hechas["0:1"]!.reps).toBe(3);
    expect(e).toMatchObject({ ejercicio: 0, numero: 2 });
  });

  it("no marca una serie vacía", () => {
    const tiempo = planDeLaSesion([linea({ ord: 1, name: "Plancha", regimen: "tiempo", reps: null, duration_s: null })]);
    const e = correr(tiempo, [{ tipo: "empezar", now: T0 }, { tipo: "serieHecha", now: T0 }]);
    expect(e.fase).toBe("serie");
    expect(e.hechas).toEqual({});
  });

  it("una sesión sin ejercicios va directa al resumen", () => {
    expect(estadoInicial(planDeLaSesion([])).fase).toBe("resumen");
  });

  it("guarda a medias y restaura solo si la prescripción es la misma", () => {
    const e = correr(plan, [{ tipo: "empezar", now: T0 }, { tipo: "serieHecha", now: T0 + 1 }]);
    const texto = serializar(plan, e);
    expect(deserializar(plan, texto)).toEqual(e);
    const cambiada = planDeLaSesion(ITEMS.map((i) => (i.ord === 1 ? { ...i, sets: 4 } : i)));
    expect(deserializar(cambiada, texto)).toBeNull();
    expect(deserializar(plan, "{roto")).toBeNull();
    expect(deserializar(plan, null)).toBeNull();
  });
});

describe("temporizador de descanso", () => {
  it("cuenta con el reloj, no con ticks", () => {
    const d = empezarDescanso(150, T0);
    expect(restanteS(d, T0)).toBe(150);
    expect(restanteS(d, T0 + 41_200)).toBe(109);
    expect(formatoReloj(restanteS(d, T0 + 42_000))).toBe("1:48");
    expect(fraccionRestante(d, T0 + 75_000)).toBeCloseTo(0.5);
    expect(haAcabado(d, T0 + 149_999)).toBe(false);
    expect(haAcabado(d, T0 + 150_000)).toBe(true);
    expect(restanteS(d, T0 + 999_000)).toBe(0);
  });

  it("±15 s, y quitar nunca lo deja acabado en el pasado", () => {
    const d = empezarDescanso(60, T0);
    expect(sumarAlDescanso(d, 15, T0).totalS).toBe(75);
    expect(restanteS(sumarAlDescanso(d, -15, T0 + 10_000), T0 + 10_000)).toBe(35);
    const casi = sumarAlDescanso(d, -15, T0 + 55_000);
    expect(casi.totalS).toBe(55);
    expect(haAcabado(casi, T0 + 55_000)).toBe(true);
  });

  it("formatea mm:ss", () => {
    expect(formatoReloj(5)).toBe("0:05");
    expect(formatoReloj(0)).toBe("0:00");
    expect(formatoReloj(-3)).toBe("0:00");
    expect(formatoReloj(600)).toBe("10:00");
  });
});

describe("resumen y lo que se guarda", () => {
  const plan = planDeLaSesion(ITEMS, new Map([[1, 70]]));
  const e = correr(plan, [
    { tipo: "empezar", now: T0 },
    { tipo: "serieHecha", now: T0 + 5 * 60_000 },
    { tipo: "terminarDescanso" },
    { tipo: "ajustar", campo: "reps", delta: -1 },
    { tipo: "serieHecha", now: T0 + 10 * 60_000 },
    { tipo: "saltarEjercicio", now: T0 + 11 * 60_000 },
    { tipo: "fijar", campo: "segundos", valor: 25 },
    { tipo: "serieHecha", now: T0 + 12 * 60_000 },
    { tipo: "serieHecha", now: T0 + 13 * 60_000 },
  ]);

  it("compara lo pautado con lo hecho y marca lo que se quedó corto", () => {
    const r = resumenDeLaSesion(plan, e);
    expect(r).toMatchObject({ seriesHechas: 4, seriesTotales: 5, kgLevantados: 630, minutos: 13, porDebajo: 2 });
    expect(r.ejercicios[0]).toEqual({
      nombre: "Sentadilla",
      pauta: "2 × 5 · 80 %",
      hechas: [{ texto: "5", corta: false }, { texto: "4", corta: true }],
      carga: "× 70 kg",
      saltado: false,
    });
    expect(r.ejercicios[1]).toMatchObject({ hechas: [], saltado: true });
    expect(r.ejercicios[2]!.hechas).toEqual([{ texto: "25s", corta: true }, { texto: "30s", corta: false }]);
    expect(resumenEnTexto(r)).toBe("Sentadilla: 5·4 × 70 kg; Plancha lateral: 25s·30s");
  });

  it("guarda una fila por serie hecha, colgada de su línea", () => {
    expect(filasParaGuardar(plan, e)).toEqual([
      { item_id: 10, set_no: 1, reps_done: 5, load_kg: 70, duration_s: null, done_at: "2026-12-20T18:05:00.000Z" },
      { item_id: 10, set_no: 2, reps_done: 4, load_kg: 70, duration_s: null, done_at: "2026-12-20T18:10:00.000Z" },
      { item_id: 30, set_no: 1, reps_done: null, load_kg: null, duration_s: 25, done_at: "2026-12-20T18:12:00.000Z" },
      { item_id: 30, set_no: 2, reps_done: null, load_kg: null, duration_s: 30, done_at: "2026-12-20T18:13:00.000Z" },
    ]);
  });

  it("una línea sin id no se guarda", () => {
    const sinId = planDeLaSesion(ITEMS.map((i) => ({ ...i, id: null })));
    const hecho = correr(sinId, [{ tipo: "empezar", now: T0 }, { tipo: "serieHecha", now: T0 }]);
    expect(filasParaGuardar(sinId, hecho)).toEqual([]);
  });
});
