import { describe, expect, it } from "vitest";

import type { CalendarAssignment, CalendarDay } from "./calendar";
import {
  cumplidoPorDeporte,
  horasMinutos,
  resumenDeLaSemana,
  semanaIso,
  type LecturaDeForma,
  type PuntoDeForma,
} from "./semana-del-calendario";

const DIAS = ["2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"];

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

const fila = (r: ReturnType<typeof resumenDeLaSemana>, clave: string) => r.filas.find((f) => f.clave === clave);

describe("horasMinutos", () => {
  it("escribe h:mm", () => {
    expect(horasMinutos(0)).toBe("0:00");
    expect(horasMinutos(34_020)).toBe("9:27");
    expect(horasMinutos(59 * 60 + 40)).toBe("1:00");
  });
});

describe("semanaIso", () => {
  it("da el número de semana ISO", () => {
    expect(semanaIso("2026-09-28")).toBe(40);
    expect(semanaIso("2026-01-01")).toBe(1);
    expect(semanaIso("2027-01-01")).toBe(53);
    expect(semanaIso("2024-12-30")).toBe(1);
  });
});

describe("resumenDeLaSemana", () => {
  it("suma lo planificado y lo hecho por deporte, con su fracción", () => {
    const porFecha = dias([
      [
        "2026-09-28",
        {
          assignments: [
            entreno({
              id: "a",
              planned: { duration_s: 3600, distance_m: 10_000 },
              planned_tss: 60,
              primary_match: {
                id: "i1",
                name: null,
                sport_type: "Run",
                discipline_code: "carrera",
                moving_time_s: 3000,
                distance_m: 9000,
              },
            }),
          ],
        },
      ],
      [
        "2026-09-29",
        {
          loose_activities: [
            { id: "i2", name: null, sport_type: "Ride", discipline_code: "ciclismo", moving_time_s: 1800, distance_m: 15_000 },
          ],
        },
      ],
    ]);
    const r = resumenDeLaSemana(DIAS, porFecha, "2026-10-01", forma({ "2026-09-28": { tss: 50 }, "2026-09-29": { tss: 20 }, "2026-09-30": {}, "2026-10-01": {} }));

    expect(r.numero).toBe(40);
    expect(r.sesiones).toBe(1);
    expect(r.hechas).toBe(1);
    expect(fila(r, "total-duracion")).toMatchObject({ plan: "1:00", hecho: "1:20" });
    expect(fila(r, "total-tss")).toMatchObject({ plan: "60", hecho: "70" });
    expect(fila(r, "carrera-duracion")).toMatchObject({ plan: "1:00", hecho: "0:50" });
    expect(fila(r, "carrera-distancia")).toMatchObject({ plan: "10", hecho: "9", unidad: "km", fraccion: 0.9 });
    // Bici sin plan pero hecha: sale, sin barra.
    expect(fila(r, "ciclismo-duracion")).toMatchObject({ plan: null, hecho: "0:30", fraccion: null });
    // Natación ni planificada ni hecha: no sale.
    expect(fila(r, "natacion-duracion")).toBeUndefined();
    // Las mismas sumas, en segundos, para la barra apilada.
    expect(r.volumen).toEqual({
      plan: 3600,
      hecho: 4800,
      deportes: [
        { deporte: "natacion", plan: 0, hecho: 0 },
        { deporte: "ciclismo", plan: 0, hecho: 1800 },
        { deporte: "carrera", plan: 3600, hecho: 3000 },
      ],
      hechoSinDeporte: 0,
    });
  });

  it("una suma con huecos lleva «≥»; sin ningún dato, «—»", () => {
    const porFecha = dias([
      [
        "2026-09-30",
        {
          assignments: [
            entreno({ id: "a", discipline_code: "natacion", planned: { duration_s: 0, distance_m: 3000 } }),
            entreno({ id: "b", discipline_code: "natacion", planned: { duration_s: 1800, distance_m: 1500 } }),
          ],
        },
      ],
    ]);
    const r = resumenDeLaSemana(DIAS, porFecha, "2026-09-27", { estado: "error" });
    expect(fila(r, "natacion-duracion")?.plan).toBe("≥0:30");
    expect(fila(r, "natacion-distancia")).toMatchObject({ plan: "4500", unidad: "m" });
    expect(fila(r, "total-tss")?.plan).toBe("—");
  });

  it("una semana futura no tiene hecho ni barra", () => {
    const porFecha = dias([["2026-09-30", { assignments: [entreno({ id: "a", planned: { duration_s: 3600, distance_m: 0 } })] }]]);
    const r = resumenDeLaSemana(DIAS, porFecha, "2026-09-20", forma({ "2026-10-04": { ctl: 52.4, atl: 43, tsb: 8.6 } }));
    expect(fila(r, "total-duracion")).toMatchObject({ plan: "1:00", hecho: null, fraccion: null });
    expect(r.volumen.plan).toBe(3600);
    expect(r.volumen.hecho).toBeNull();
    expect(r.forma).toEqual({ ctl: 52.4, atl: 43, tsb: 8.6, prevista: true });
  });

  it("sin PMC el TSS hecho y la forma dicen «—», no cero", () => {
    const r = resumenDeLaSemana(DIAS, dias([]), "2026-10-10", { estado: "error" });
    expect(fila(r, "total-tss")?.hecho).toBe("—");
    expect(fila(r, "total-duracion")?.hecho).toBe("0:00");
    expect(r.forma).toBeNull();
  });

  it("la forma de una semana acabada es real", () => {
    // Si los datos acaban antes de ese domingo, su forma no se sabe; la carga registrada, sí.
    const leida = forma({ "2026-10-04": { ctl: 50, atl: 40, tsb: 10 } });
    if (leida.estado === "ok") expect(resumenDeLaSemana(DIAS, dias([]), "2026-10-10", { ...leida, hasta: "2026-10-01" }).forma).toBeNull();
    const r = resumenDeLaSemana(DIAS, dias([]), "2026-10-10", forma({ "2026-10-04": { ctl: 50, atl: 40, tsb: 10 } }));
    expect(r.forma?.prevista).toBe(false);
  });

  it("lo hecho después de hoy no cuenta", () => {
    const porFecha = dias([
      ["2026-10-02", { loose_activities: [{ id: "x", name: null, sport_type: "Run", discipline_code: "carrera", moving_time_s: 600, distance_m: 2000 }] }],
    ]);
    const r = resumenDeLaSemana(DIAS, porFecha, "2026-10-01", { estado: "error" });
    expect(fila(r, "total-duracion")?.hecho).toBe("0:00");
  });
});

describe("cumplidoPorDeporte (la semana pasada)", () => {
  it("mide por distancia si la había y por duración si no, con la vara de cada entreno", () => {
    const d = dias([
      [
        "2026-09-28",
        {
          assignments: [
            entreno({
              id: "n",
              discipline_code: "natacion",
              planned: { duration_s: 3000, distance_m: 2000 } as CalendarAssignment["planned"],
              primary_match: { moving_time_s: 3100, distance_m: 2020 } as CalendarAssignment["primary_match"],
            }),
            entreno({
              id: "c",
              discipline_code: "carrera",
              planned: { duration_s: 3600, distance_m: 0 } as CalendarAssignment["planned"],
              primary_match: { moving_time_s: 2400, distance_m: 6000 } as CalendarAssignment["primary_match"],
            }),
            entreno({
              id: "b",
              discipline_code: "ciclismo",
              planned: { duration_s: 3600, distance_m: 0 } as CalendarAssignment["planned"],
            }),
          ],
        },
      ],
    ]);
    const r = resumenDeLaSemana(DIAS, d, "2026-10-10", { estado: "error" });
    expect(cumplidoPorDeporte(r)).toEqual([
      { deporte: "natacion", hecho: "2020 m", pct: 101, estado: "ok" },
      { deporte: "ciclismo", hecho: "0 min", pct: 0, estado: "missed" },
      { deporte: "carrera", hecho: "6 km", pct: 67, estado: "partial" },
    ]);
  });

  it("una semana que aún no ha empezado no tiene nada cumplido", () => {
    const d = dias([["2026-09-28", { assignments: [entreno({ id: "x", planned: { duration_s: 3600 } as CalendarAssignment["planned"] })] }]]);
    expect(cumplidoPorDeporte(resumenDeLaSemana(DIAS, d, "2026-09-01", { estado: "error" }))).toEqual([]);
  });
});

describe("sesión marcada como hecha sin datos del reloj (N-01)", () => {
  it("cuenta lo planificado como hecho: la semana no dice 0 con la sesión hecha", () => {
    const porFecha = dias([
      [
        "2026-09-28",
        {
          assignments: [
            entreno({ id: "n", status: "completed", discipline_code: "natacion", planned: { duration_s: 3000, distance_m: 2100 } }),
          ],
        },
      ],
    ]);
    const r = resumenDeLaSemana(DIAS, porFecha, "2026-10-04", forma({}));
    expect(r.volumen.hecho).toBe(3000);
    expect(fila(r, "total-duracion")?.hecho).toBe("0:50");
    expect(fila(r, "natacion-distancia")?.hecho).toMatch(/^2.?100$/);
  });
  it("una sesión solo planificada no suma", () => {
    const porFecha = dias([["2026-09-28", { assignments: [entreno({ id: "p", planned: { duration_s: 3000, distance_m: 0 } })] }]]);
    expect(resumenDeLaSemana(DIAS, porFecha, "2026-10-04", forma({})).volumen.hecho).toBe(0);
  });
});
