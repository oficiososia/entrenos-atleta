import { describe, expect, it } from "vitest";

import type { CalendarAssignment, CalendarDay } from "./calendar";
import { formaConTendencia, proximaCarrera, semanaDelPanel } from "./panel-de-hoy";
import type { LecturaDeForma, PuntoDeForma } from "./semana-del-calendario";

const DIAS = ["2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"];
const HOY = "2026-09-30";

function entreno(p: Partial<CalendarAssignment> & Pick<CalendarAssignment, "id">): CalendarAssignment {
  return {
    status: "planned",
    discipline_code: "carrera",
    title: "Carrera",
    tipo: null,
    structure: null,
    planned: null,
    planned_tss: null,
    primary_match: null,
    compliance: "pending",
    compliance_pct: null,
    ...p,
  };
}

function dias(entradas: Array<[string, Partial<CalendarDay>]>): Map<string, CalendarDay> {
  return new Map(entradas.map(([date, d]) => [date, { date, assignments: [], loose_activities: [], ...d }]));
}

function forma(puntos: Record<string, Partial<PuntoDeForma>>): LecturaDeForma {
  return {
    estado: "ok",
    porDia: new Map(Object.entries(puntos).map(([k, v]) => [k, { tss: 0, ctl: 0, atl: 0, tsb: 0, ...v }])),
  };
}

const actividad = (p: { id: string; s: number; m?: number }) => ({
  id: p.id,
  name: null,
  sport_type: null,
  discipline_code: "carrera" as const,
  moving_time_s: p.s,
  distance_m: p.m ?? null,
});

describe("semanaDelPanel", () => {
  const porFecha = dias([
    [
      "2026-09-28",
      {
        assignments: [
          entreno({
            id: "a",
            planned: { duration_s: 3600, distance_m: 10_000 },
            planned_tss: 60,
            primary_match: actividad({ id: "x", s: 3000, m: 9000 }),
            compliance: "ok",
          }),
        ],
      },
    ],
    [
      "2026-09-29",
      {
        assignments: [entreno({ id: "b", planned: { duration_s: 1800, distance_m: 0 }, compliance: "missed" })],
        loose_activities: [actividad({ id: "y", s: 600 })],
      },
    ],
    ["2026-10-02", { assignments: [entreno({ id: "c", planned: { duration_s: 2400, distance_m: 0 }, planned_tss: 40 })] }],
  ]);
  const pmc = forma({ "2026-09-28": { tss: 55 }, "2026-09-29": { tss: 8 }, "2026-09-30": { tss: 0 } });
  const s = semanaDelPanel(DIAS, porFecha, HOY, pmc);

  it("da los totales de la semana con las sumas del calendario", () => {
    expect(s.plan).toEqual({ tiempo: 7800, distancia: 10_000, tss: 100 });
    expect(s.hecho).toEqual({ tiempo: 3600, distancia: 9000, tss: 63 });
    expect(s.tssDesconocido).toBe(false);
  });

  it("pinta cada día con lo suyo, y lo que no ha llegado no tiene hecho", () => {
    expect(s.dias).toHaveLength(7);
    expect(s.dias[0].plan.tiempo).toBe(3600);
    expect(s.dias[0].hecho?.tiempo).toBe(3000);
    expect(s.dias[1].hecho?.tss).toBe(8);
    expect(s.dias[2].esHoy).toBe(true);
    expect(s.dias[4].plan.tss).toBe(40);
    expect(s.dias[4].hecho).toBeNull();
  });

  it("cuenta el cumplimiento; las sueltas son «sin plan» y lo pendiente va aparte", () => {
    expect(s.cumplimiento.ok).toBe(1);
    expect(s.cumplimiento.missed).toBe(1);
    expect(s.cumplimiento.unplanned).toBe(1);
    expect(s.porHacer).toBe(1);
  });

  it("sin PMC el TSS hecho no se inventa", () => {
    const sinPmc = semanaDelPanel(DIAS, porFecha, HOY, { estado: "error" });
    expect(sinPmc.tssDesconocido).toBe(true);
    expect(sinPmc.dias[0].tssDesconocido).toBe(true);
  });
});

describe("formaConTendencia", () => {
  it("toma el último punto real y su cambio en siete días", () => {
    const f = formaConTendencia([
      { date: "2026-09-23", tss: 0, ctl: 40.4, atl: 50, tsb: -5 },
      { date: "2026-09-29", tss: 0, ctl: 44, atl: 47, tsb: -2 },
      { date: "2026-09-30", tss: 0, ctl: 45.2, atl: 44.6, tsb: 1.4 },
    ]);
    expect(f).toEqual({
      fecha: "2026-09-30",
      ctl: { valor: 45, delta: 5 },
      atl: { valor: 45, delta: -5 },
      tsb: { valor: 1, delta: 6 },
    });
  });

  it("sin el punto de hace siete días no hay tendencia; sin puntos, nada", () => {
    expect(formaConTendencia([{ date: "2026-09-30", tss: 0, ctl: 10, atl: 10, tsb: 0 }])?.ctl.delta).toBeNull();
    expect(formaConTendencia([])).toBeNull();
  });
});

describe("proximaCarrera", () => {
  const ev = (id: string, event_date: string, priority: "A" | "B" | "C" = "B") => ({ id, event_date, name: id, priority });
  it("la más cercana de hoy en adelante, de cualquier prioridad", () => {
    const r = proximaCarrera([ev("pasada", "2026-09-01", "A"), ev("lejos", "2027-03-01", "A"), ev("cerca", "2026-11-01", "C")], HOY);
    expect(r.siguiente?.id).toBe("cerca");
    expect(r.proximas).toBe(2);
  });
  it("sin ninguna por delante", () => {
    expect(proximaCarrera([ev("pasada", "2026-09-01")], HOY)).toEqual({ siguiente: null, proximas: 0 });
  });
});
