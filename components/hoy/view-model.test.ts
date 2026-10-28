import { describe, expect, it } from "vitest";

import { weekIsosOf } from "@/lib/athlete/agenda";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import type { CurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import type { GoalEvent } from "@/lib/athlete/goal-events";

import { buildHoyView, duracionDeMeta } from "./view-model";

/**
 * `buildHoyView` no calcula entreno: reparte lo que ya calculan
 * `lib/athlete/*`. Lo que se prueba aquí es exactamente eso — el REPARTO — y
 * sobre todo los estados que el diseño no dibuja y que un atleta se encuentra
 * el primer día: día de descanso, semana sin nada con que comparar, coach que
 * no fijó objetivo de TSS.
 */

const TODAY = "2026-08-05";
const WEEK = weekIsosOf(TODAY);

function assignment(over: Partial<AthleteAssignment>): AthleteAssignment {
  return {
    id: "a1",
    scheduled_date: TODAY,
    scheduled_time: null,
    status: "planned",
    athlete_feedback: null,
    athlete_rpe: null,
    athlete_feeling: null,
    title: "Rodaje suave",
    discipline_code: "carrera",
    description: "",
    structure: null,
    strength: [],
    bloques: null,
    planned: { distance_m: 10_000, duration_s: 3_600 },
    planned_tss: null,
    sin_datos_del_reloj: false,
    actividades_emparejadas: [],
    compliance: { kind: "pending", pct: null, basis: null },
    ...over,
  };
}

const MICRO: CurrentMicrocycleTarget = {
  targetTss: 400,
  microcycleId: "m1",
  mesocycleLabel: "Construcción",
  weekStart: WEEK[0],
};

function build(over: Partial<Parameters<typeof buildHoyView>[0]> = {}) {
  return buildHoyView({
    assignments: [],
    previousWeek: null,
    micro: null,
    todayIso: TODAY,
    ...over,
  });
}

describe("buildHoyView · día en foco", () => {
  it("pone en el hero el entreno PENDIENTE cuando el día tiene varios", () => {
    const view = build({
      assignments: [
        assignment({ id: "hecho", status: "completed", title: "Nado mañana" }),
        assignment({ id: "pendiente", status: "planned", title: "Tirada tarde" }),
      ],
    });
    // Un atleta que ya nadó por la mañana necesita ver la tirada de la tarde,
    // no la que acaba de terminar.
    expect(view.hero?.id).toBe("pendiente");
    expect(view.rest.map((r) => r.id)).toEqual(["hecho"]);
  });

  it("sin entreno en el día en foco deja el hero a null (día de descanso)", () => {
    const view = build({
      assignments: [assignment({ id: "otro", scheduled_date: WEEK[0] })],
    });
    expect(view.hero).toBeNull();
    expect(view.focusIsToday).toBe(true);
    expect(view.focusLabel).toBe("Hoy");
  });

  it("respeta el día que llega por ?day= y marca que el foco no es hoy", () => {
    const other = WEEK[0] === TODAY ? WEEK[1] : WEEK[0];
    const view = build({
      focusIso: other,
      assignments: [
        assignment({ id: "hoy" }),
        assignment({ id: "ese", scheduled_date: other, title: "Series" }),
      ],
    });
    expect(view.hero?.id).toBe("ese");
    expect(view.focusIso).toBe(other);
    expect(view.focusIsToday).toBe(false);
    // El de hoy no desaparece: baja a la lista de la semana.
    expect(view.rest.map((r) => r.id)).toContain("hoy");
  });
});

describe("buildHoyView · tarjeta de la semana", () => {
  it("no inventa tendencia cuando no hay semana anterior", () => {
    const view = build({
      assignments: [assignment({ status: "completed" })],
      previousWeek: [],
    });
    // Una flecha verde contra una semana vacía diría "has mejorado" cuando lo
    // que pasa es que no hay dato.
    expect(view.kpis.map((k) => k.trend)).toEqual([null, null, null, null]);
  });

  it("deja tssPct en null si el coach no fijó objetivo", () => {
    expect(build({ assignments: [assignment({})] }).tssPct).toBeNull();
    expect(build({ assignments: [assignment({})] }).targetTss).toBeNull();
  });

  it("usa el objetivo del microciclo cuando existe", () => {
    const view = build({ assignments: [assignment({})], micro: MICRO });
    expect(view.targetTss).toBe(400);
    expect(view.phaseLabel).toBe("Construcción");
    expect(view.tssPct).toBe(0);
  });

  it("cuenta hechos sobre el total de la semana", () => {
    const view = build({
      assignments: [
        assignment({ id: "1", status: "completed" }),
        assignment({ id: "2", status: "planned", scheduled_date: WEEK[6] }),
      ],
    });
    expect(view.doneCount).toBe(1);
    expect(view.weekCount).toBe(2);
  });
});

describe("buildHoyView · tira de días", () => {
  it("devuelve siempre siete celdas, una por día de la semana", () => {
    const view = build();
    expect(view.days).toHaveLength(7);
    expect(view.days.map((d) => d.iso)).toEqual(WEEK);
    expect(view.days.every((d) => d.dots.length === 0 && d.durationLabel === "")).toBe(true);
  });

  it("marca el día del evento objetivo", () => {
    const day = WEEK[3];
    const event: GoalEvent = {
      id: "e1",
      athlete_id: "at1",
      event_date: day,
      name: "Triatlón de Pamplona",
      priority: "A",
      sport: "triathlon",
      distance: null,
      notes: null,
      created_by: null,
      created_at: "",
      updated_at: "",
      origen: "propia",
      grupo: null,
      carrera: null,
    };
    const view = build({ eventsByDate: new Map([[day, [event]]]) });
    const cell = view.days.find((d) => d.iso === day);
    expect(cell?.eventLabel).toContain("Triatlón de Pamplona");
    expect(view.days.filter((d) => d.eventLabel != null)).toHaveLength(1);
  });

  it("la cabecera y la tarjeta de Nexo: fecha larga, disciplina, meta y puntos de la tira", () => {
    const view = build({
      assignments: [
        assignment({ id: "a1", planned: { distance_m: 11_200, duration_s: 3_600 }, planned_tss: 74 }),
        assignment({ id: "a2", discipline_code: "natacion", planned: { distance_m: 2_500, duration_s: 0 } }),
      ],
    });
    expect(view.fechaLarga).toBe("Miércoles, 5 de agosto");
    expect(view.hero?.disciplineLabel).toBe("Carrera");
    expect(view.hero?.metaLabel).toBe("60 min · 11,2 km · 74 TSS");
    const hoy = view.days.find((d) => d.iso === TODAY);
    expect(hoy?.dots).toEqual(["var(--discipline-carrera)", "var(--discipline-natacion)"]);
    expect(view.days.filter((d) => d.iso !== TODAY).every((d) => d.dots.length === 0)).toBe(true);
  });

  it("la fuerza se nombra por sus ejercicios y la natación va en metros", () => {
    const fuerza = build({
      assignments: [
        assignment({
          discipline_code: null,
          planned: null,
          strength: [{ ord: 1 } as AthleteAssignment["strength"][number]],
        }),
      ],
    });
    expect(fuerza.hero?.disciplineLabel).toBe("Fuerza");
    expect(fuerza.hero?.metaLabel).toBe("1 ejercicio");
    const nado = build({
      assignments: [assignment({ discipline_code: "natacion", planned: { distance_m: 3_200, duration_s: 0 } })],
    });
    expect(nado.hero?.metaLabel).toBe("3200 m");
  });

  it("la meta cuenta en minutos hasta hora y media, y en horas a partir de ahí", () => {
    expect(duracionDeMeta(45 * 60)).toBe("45 min");
    expect(duracionDeMeta(60 * 60)).toBe("60 min");
    expect(duracionDeMeta(89 * 60 + 20)).toBe("89 min");
    expect(duracionDeMeta(90 * 60)).toBe("1 h 30 min");
    expect(duracionDeMeta(2 * 3600)).toBe("2 h");
    expect(duracionDeMeta(2 * 3600 + 5 * 60)).toBe("2 h 5 min");
  });
});
