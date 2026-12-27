import { describe, expect, it } from "vitest";

import type { CalendarActivity, CalendarAssignment, CalendarDay } from "./calendar";
import { estadoDeLosDatos, frasesDeLaSemana, resumenSemanal, type ResumenSemanal } from "./resumen-semanal";
import { diasDeLaSemana } from "./vista-del-calendario";

const LUNES = "2026-12-21";
const D = diasDeLaSemana(LUNES);
const AL_DIA = { primera: "2026-01-05", ultima: "2026-12-27" };

type Deporte = "natacion" | "ciclismo" | "carrera";
const TIPO: Record<Deporte, string> = { natacion: "Swim", ciclismo: "Ride", carrera: "Run" };

let n = 0;
const act = (deporte: Deporte | null, s: number, m = 0, sport_type = deporte ? TIPO[deporte] : "Yoga"): CalendarActivity => ({
  id: `i${++n}`,
  name: null,
  sport_type,
  discipline_code: deporte,
  moving_time_s: s,
  distance_m: m || null,
});

function sesion(deporte: Deporte | null, plan: number | null, p: Partial<CalendarAssignment> = {}): CalendarAssignment {
  return {
    id: `s${++n}`,
    status: "planned",
    discipline_code: deporte,
    title: "Sesión",
    tipo: null,
    structure: null,
    planned: plan ? { duration_s: plan, distance_m: 0 } : null,
    planned_tss: null,
    primary_match: null,
    compliance: "pending",
    compliance_pct: null,
    ...p,
  };
}
const hecha = (deporte: Deporte, plan: number, s: number, p: Partial<CalendarAssignment> = {}) =>
  sesion(deporte, plan, { status: "completed", primary_match: act(deporte, s), compliance: "ok", ...p });

type Dias = Record<string, Partial<Pick<CalendarDay, "assignments" | "loose_activities">>>;

function resumen(hoy: string, dias: Dias, extra: Partial<Parameters<typeof resumenSemanal>[0]> = {}, lunes = LUNES): ResumenSemanal {
  const porFecha = new Map<string, CalendarDay>(
    Object.entries(dias).map(([date, d]) => [date, { date, assignments: [], loose_activities: [], ...d }]),
  );
  const deLaSemana = [...porFecha.values()].flatMap((d) =>
    [...d.loose_activities, ...d.assignments.flatMap((a) => a.primary_match ?? [])].map((a) => ({
      id: a.id,
      start_date_local: `${d.date}T08:00:00`,
      moving_time_s: a.moving_time_s,
    })),
  );
  const { actividades = [], ...resto } = extra;
  return resumenSemanal({ lunes, hoy, porFecha, tramo: AL_DIA, ...resto, actividades: [...deLaSemana, ...actividades] });
}
const frases = (hoy: string, dias: Dias, extra?: Parameters<typeof resumen>[2]) =>
  frasesDeLaSemana(resumen(hoy, dias, extra), hoy).map((f) => f.replaceAll("\u00a0", " "));

describe("resumenSemanal", () => {
  it("suma lo previsto y lo hecho por deporte, con su distancia y su carga", () => {
    const r = resumen(
      D[6]!,
      {
        [D[0]!]: { assignments: [hecha("carrera", 3600, 3300, { planned: { duration_s: 3600, distance_m: 10_000 }, planned_tss: 60, primary_match: act("carrera", 3300, 9000) })] },
        [D[2]!]: { assignments: [sesion("ciclismo", 7200, { compliance: "missed", planned_tss: 100 })], loose_activities: [act("natacion", 1800, 1500)] },
      },
      { carga: new Map([[D[0]!, { 3: 55 }], [D[2]!, { 1: 20 }]]) },
    );
    expect(r.tiempo).toEqual({ plan: 10_800, hecho: 5100 });
    expect(r.sesiones).toMatchObject({ previstas: 2, hechas: 1 });
    expect(r.carga).toEqual({ plan: 160, hecho: 75 });
    expect(r.deportes.map((d) => [d.clave, d.tiempo, d.distancia, d.carga])).toEqual([
      ["natacion", { plan: 0, hecho: 1800 }, { plan: 0, hecho: 1500 }, { plan: 0, hecho: 20 }],
      ["ciclismo", { plan: 7200, hecho: 0 }, { plan: null, hecho: 0 }, { plan: 100, hecho: 0 }],
      ["carrera", { plan: 3600, hecho: 3300 }, { plan: 10_000, hecho: 9000 }, { plan: 60, hecho: 55 }],
    ]);
  });

  it("si a una sesión le falta la cifra, lo previsto de esa cifra no se dice", () => {
    const r = resumen(D[6]!, { [D[0]!]: { assignments: [sesion("carrera", 3600, { planned_tss: 60 }), sesion("carrera", null)] } }, { carga: new Map() });
    expect(r.carga?.plan).toBeNull();
    expect(r.sinDuracion).toBe(1);
  });

  it("lo que no ha llegado no tiene hecho, y hoy va señalado", () => {
    const r = resumen(D[2]!, { [D[4]!]: { assignments: [sesion("carrera", 3600)] } });
    expect(r.dias.map((d) => d.hecho)).toEqual([0, 0, 0, null, null, null, null]);
    expect(r.dias.findIndex((d) => d.esHoy)).toBe(2);
    expect(r.sesiones.porHacer).toBe(1);
  });

  it("la fuerza y lo que no es de los tres deportes van en su fila", () => {
    const r = resumen(D[6]!, { [D[1]!]: { loose_activities: [act(null, 1800, 0, "WeightTraining")] }, [D[2]!]: { loose_activities: [act(null, 2700)] } });
    expect(r.deportes).toEqual([expect.objectContaining({ clave: "otros", nombre: "Fuerza y otros", tiempo: { plan: 0, hecho: 4500 }, carga: null })]);
  });

  it("la semana del cambio de año es una: del 28 de diciembre al 3 de enero", () => {
    const r = resumen(
      "2027-01-02",
      { "2026-12-29": { assignments: [hecha("carrera", 3600, 3600)] }, "2027-01-01": { loose_activities: [act("natacion", 1800)] }, "2027-01-03": { assignments: [sesion("ciclismo", 7200)] } },
      { tramo: { primera: "2026-01-05", ultima: "2027-01-02" } },
      "2026-12-28",
    );
    expect([r.lunes, r.domingo, r.enCurso]).toEqual(["2026-12-28", "2027-01-03", true]);
    expect(r.dias.map((d) => d.iso)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(r.tiempo).toEqual({ plan: 10_800, hecho: 5400 });
    expect(r.sesiones).toMatchObject({ previstas: 2, hechas: 1, porHacer: 1 });
  });
});

describe("estadoDeLosDatos", () => {
  const base = { lunes: LUNES, hoy: "2026-12-27", sinDato: 0 };
  it("la importación parada: nada desde una fecha es que puede faltar, no que no entrenara", () => {
    expect(estadoDeLosDatos({ ...base, tramo: { primera: "2026-01-05", ultima: "2026-12-21" } })).toEqual({ tipo: "callado", ultima: "2026-12-21" });
    // Dos días sin nada y ninguna sesión en duda: un descanso cualquiera.
    expect(estadoDeLosDatos({ ...base, tramo: { primera: "2026-01-05", ultima: "2026-12-25" } })).toEqual({ tipo: "al-dia" });
    expect(estadoDeLosDatos({ ...base, sinDato: 1, tramo: { primera: "2026-01-05", ultima: "2026-12-26" } })).toMatchObject({ tipo: "callado" });
  });
  it("con plan en esos días y ninguna sesión en duda, el silencio es descanso", () => {
    const tramo = { primera: "2026-01-05", ultima: "2026-12-21" };
    const plan = [{ scheduled_date: "2026-12-27", status: "planned", compliance: "pending" as const }];
    expect(estadoDeLosDatos({ ...base, tramo, sesiones: plan })).toEqual({ tipo: "al-dia" });
    expect(estadoDeLosDatos({ ...base, tramo: { ...tramo, ultima: "2026-12-16" }, sesiones: plan })).toMatchObject({ tipo: "callado" });
    expect(estadoDeLosDatos({ ...base, tramo, sinDato: 1, sesiones: plan })).toMatchObject({ tipo: "callado" });
  });
  it("una semana pasada se mira hasta su domingo", () => {
    expect(estadoDeLosDatos({ lunes: "2026-12-07", hoy: "2026-12-27", sinDato: 0, tramo: { primera: "2026-01-05", ultima: "2026-12-14" } })).toEqual({ tipo: "al-dia" });
  });
  it("antes de su primera actividad, y sin ninguna", () => {
    expect(estadoDeLosDatos({ ...base, lunes: "2026-11-02", tramo: { primera: "2026-12-01", ultima: "2026-12-27" } })).toEqual({ tipo: "antes", primera: "2026-12-01" });
    expect(estadoDeLosDatos({ ...base, sinDato: 2, tramo: null })).toEqual({ tipo: "ninguna" });
    expect(estadoDeLosDatos({ ...base, tramo: null })).toEqual({ tipo: "al-dia" });
  });
  it("si no se pudo leer, no se dice nada", () => {
    expect(estadoDeLosDatos({ ...base, sinDato: 2, tramo: undefined })).toEqual({ tipo: "al-dia" });
  });
});

describe("frasesDeLaSemana", () => {
  it("en curso: lo que llevas, lo previsto y lo que queda", () => {
    expect(
      frases(D[2]!, {
        [D[0]!]: { assignments: [hecha("carrera", 3600, 3300)] },
        [D[1]!]: { assignments: [hecha("natacion", 3600, 3600)] },
        [D[4]!]: { assignments: [sesion("ciclismo", 7200)] },
      }, { tramo: { primera: "2026-01-05", ultima: D[2]! } }),
    ).toEqual(["Llevas registradas 1:55 h de 4:00 h previstas, con 2 de 3 sesiones hechas.", "Queda 1 sesión por hacer."]);
  });

  it("acabada: nombra el deporte que más se separó, sin buscarle una causa", () => {
    expect(
      frases("2026-12-30", {
        [D[0]!]: { assignments: [hecha("carrera", 3600, 3500)] },
        [D[5]!]: { assignments: [sesion("ciclismo", 7200, { compliance: "missed" })] },
      }, { tramo: { primera: "2026-01-05", ultima: "2026-12-29" } }),
    ).toEqual([
      "Quedaron registrados 58 min de 3:00 h previstas (32 %), con 1 de 2 sesiones hechas.",
      "La mayor diferencia está en ciclismo: nada registrado de 2:00 h previstas.",
    ]);
  });

  it("acabada y cerca de lo previsto: lo dice sin felicitar", () => {
    expect(
      frases("2026-12-30", {
        [D[0]!]: { assignments: [hecha("carrera", 3600, 3500)] },
        [D[5]!]: { assignments: [hecha("ciclismo", 7200, 7500)] },
      }, { tramo: { primera: "2026-01-05", ultima: "2026-12-29" } })[1],
    ).toBe("Ningún deporte se separó más de un 20 % de lo previsto.");
  });

  it("con la importación parada, dice que puede faltar y no compara deportes", () => {
    const f = frases("2026-12-30", { [D[0]!]: { assignments: [hecha("carrera", 3600, 3500)] }, [D[5]!]: { assignments: [sesion("ciclismo", 7200, { compliance: "sin-dato" })] } }, {
      tramo: { primera: "2026-01-05", ultima: D[0]! },
    });
    expect(f).toHaveLength(2);
    expect(f[1]).toBe("No nos ha llegado ninguna actividad desde el lunes 21 de diciembre: si has entrenado después, aquí falta.");
  });

  it("nada registrado y nada que se sepa: ni «0 %» ni «no has entrenado»", () => {
    const f = frases(D[3]!, { [D[0]!]: { assignments: [sesion("carrera", 3600, { compliance: "sin-dato" })] } }, { tramo: { primera: "2026-01-05", ultima: "2026-12-19" } });
    expect(f[0]).toBe("Aún no hay nada registrado. La semana tiene 1:00 h previstas en 1 sesión.");
    expect(f[1]).toMatch(/^No nos ha llegado ninguna actividad desde el /);
  });

  it("sin plan, lo hecho y la media de las semanas anteriores", () => {
    const anteriores = ["2026-12-01", "2026-12-08", "2026-12-15", "2026-11-24"].map((d, i) => ({ id: `v${i}`, start_date_local: `${d}T08:00:00`, moving_time_s: 7200 }));
    const dias = { [D[1]!]: { loose_activities: [act("carrera", 2700)] } };
    expect(frases(D[2]!, dias, { actividades: anteriores, tramo: { primera: "2026-01-05", ultima: D[1]! } })).toEqual([
      "Llevas registrados 45 min en 1 actividad.",
      "A estas alturas de la semana, la media de las 4 semanas anteriores era de 2:00 h.",
    ]);
    expect(frases(D[2]!, dias, { tramo: { primera: "2026-01-05", ultima: D[1]! } })[1]).toBe("Todavía no hay semanas anteriores suficientes para comparar.");
  });

  it("sin plan y con la importación parada, no compara: dice que puede faltar", () => {
    const anteriores = ["2026-12-01", "2026-12-08", "2026-12-15"].map((d, i) => ({ id: `w${i}`, start_date_local: `${d}T08:00:00`, moving_time_s: 7200 }));
    const f = frases(D[5]!, { [D[0]!]: { loose_activities: [act("carrera", 2700)] } }, { actividades: anteriores, tramo: { primera: "2026-01-05", ultima: D[0]! } });
    expect(f).toHaveLength(2);
    expect(f[1]).toMatch(/^No nos ha llegado ninguna actividad desde el lunes 21/);
  });

  it("lo marcado a mano sin datos se dice, y una sesión sin duración es «al menos»", () => {
    const f = frases(D[2]!, {
      [D[0]!]: { assignments: [sesion("carrera", 3600, { status: "completed", compliance: "sin-datos-del-reloj" as never })] },
      [D[4]!]: { assignments: [sesion("carrera", null)] },
    }, { tramo: { primera: "2026-01-05", ultima: D[2]! } });
    expect(f[0]).toContain("de al menos 1:00 h previstas");
    expect(f[2]).toBe("1 sesión está marcada como hecha sin datos del reloj y cuenta con el tiempo previsto.");
  });

  it("nunca más de tres, ni palabras que juzguen, aconsejen o busquen causas", () => {
    const casos: string[][] = [];
    for (const hoy of [D[0]!, D[3]!, D[6]!, "2026-12-30"])
      for (const ultima of ["2026-11-30", D[0]!, hoy])
        for (const dias of [
          {},
          { [D[0]!]: { assignments: [hecha("carrera", 3600, 9000), sesion("ciclismo", 7200, { compliance: "sin-dato" })] } },
          { [D[0]!]: { loose_activities: [act("natacion", 1800)] } },
          { [D[0]!]: { assignments: [sesion("carrera", 3600, { status: "completed" })] } },
        ] as Dias[])
          casos.push(frases(hoy, dias, { tramo: { primera: "2026-01-05", ultima } }));
    for (const f of casos) {
      expect(f.length).toBeGreaterThan(0);
      expect(f.length).toBeLessThanOrEqual(3);
      expect(f.join(" ")).not.toMatch(/\b(bien|genial|enhorabuena|bravo|mal|deberías|conviene|porque|cuidado|lesi|fatiga|NaN|undefined)\b/i);
    }
  });
});
