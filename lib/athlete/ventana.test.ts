import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `fetchVentanaOrThrow` (27-dic-2026): una lectura para «Hoy» y la semana. Lo
 * que no puede cambiar: que diga lo MISMO que los lectores que ya había (el de
 * las sesiones y el del Calendario) y que un fallo no se cuente como un vacío.
 */
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ currentAthleteIdOrNull: vi.fn(async () => "ath-1"), currentAthleteId: vi.fn(async () => "ath-1") }));

import { todayIso } from "@/lib/athlete/agenda";
import { fetchCalendarMonthOrThrow } from "@/lib/athlete/calendar";
import { fetchMyAssignmentsOrThrow, fetchVentanaOrThrow } from "@/lib/athlete/queries";
import { diasDelCalendario } from "@/lib/athlete/resumen-semanal";
import { lunesDe, sumarDias } from "@/lib/athlete/vista-del-calendario";
import { createClient } from "@/lib/supabase/server";

type Resultado = { data: unknown; error: unknown };

function instalar(porTabla: Record<string, Resultado>) {
  const lecturas: string[] = [];
  const from = vi.fn((tabla: string) => {
    lecturas.push(tabla);
    const r = porTabla[tabla] ?? { data: [], error: null };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cadena: any = new Proxy({}, {
      get: (_, m) => (m === "then" ? (ok: (v: Resultado) => unknown, mal: (e: unknown) => unknown) => Promise.resolve(r).then(ok, mal) : () => cadena),
    });
    return cadena;
  });
  vi.mocked(createClient).mockResolvedValue({ from, rpc: from } as unknown as Awaited<ReturnType<typeof createClient>>);
  return lecturas;
}

const HOY = todayIso();
const LUNES = lunesDe(HOY);
const PASADO = sumarDias(LUNES, -7);

const sesion = (id: string, scheduled_date: string, code: string, extra: object = {}) => ({
  id,
  scheduled_date,
  scheduled_time: null,
  status: "planned",
  athlete_feedback: null,
  athlete_rpe: null,
  athlete_feeling: null,
  custom_description: null,
  planned_duration_s: 3600,
  planned_distance_m: null,
  planned_tss: null,
  workouts: { description: `45' suaves`, structure: null, workout_blocks: { disciplines: { code } } },
  workout_sessions: null,
  strength_session_items: [],
  ...extra,
});
const actividad = (id: string, dia: string, type: string, extra: object = {}) => ({
  id,
  athlete_id: "ath-1",
  type,
  start_date_local: `${dia}T08:00:00+00:00`,
  moving_time_s: 3000,
  distance_m: 9000,
  matched_assignment_id: null,
  manual_pair: false,
  ...extra,
});

const SESIONES = [
  sesion("casada", PASADO, "carrera"),
  sesion("por-dia", sumarDias(PASADO, 1), "natacion"),
  sesion("sin-hacer", sumarDias(PASADO, 2), "ciclismo"),
];
const ACTIVIDADES = [
  actividad("i4", sumarDias(PASADO, 2), "Run"),
  actividad("i3", sumarDias(PASADO, 1), "Swim"),
  actividad("i2", PASADO, "Run", { matched_assignment_id: "casada" }),
  actividad("i1", sumarDias(PASADO, -10), "Run"),
];
const VENTANA = { athleteId: "ath-1", from: PASADO, to: sumarDias(LUNES, 6), actividadesDesde: sumarDias(LUNES, -28) };

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("fetchVentanaOrThrow", () => {
  it("tres lecturas: las sesiones y las dos fuentes de actividades", async () => {
    const lecturas = instalar({ workout_assignments: { data: SESIONES, error: null }, intervals_activities: { data: ACTIVIDADES, error: null } });
    await fetchVentanaOrThrow(VENTANA);
    expect([...lecturas].sort()).toEqual(["intervals_activities", "trainingpeaks_activities", "workout_assignments"]);
  });

  it("casa, suelta y cumple igual que los lectores de siempre", async () => {
    const tablas = { workout_assignments: { data: SESIONES, error: null }, intervals_activities: { data: ACTIVIDADES, error: null } };
    instalar(tablas);
    const v = await fetchVentanaOrThrow(VENTANA);
    instalar(tablas);
    const deSiempre = await fetchMyAssignmentsOrThrow({ from: VENTANA.from, to: VENTANA.to });
    const resumen = (as: typeof deSiempre) => as.map((a) => [a.id, a.status, a.title, a.compliance.kind, a.actividades_emparejadas.map((m) => m.activity.id)]);
    expect(resumen(v.asignaciones)).toEqual(resumen(deSiempre));
    expect(v.asignaciones.map((a) => a.actividades_emparejadas.map((m) => m.activity.id))).toEqual([["i2"], ["i3"], []]);
    expect(v.sueltas.map((a) => a.id)).toEqual(["i1", "i4"]);
    expect(v.actividades?.map((a) => a.id)).toEqual(["i1", "i2", "i3", "i4"]);
  });

  it("los días salen como los del Calendario", async () => {
    // El falso no filtra por fechas: solo lo de la semana.
    const tablas = { workout_assignments: { data: SESIONES, error: null }, intervals_activities: { data: ACTIVIDADES.slice(0, 3), error: null } };
    instalar(tablas);
    const v = await fetchVentanaOrThrow(VENTANA);
    instalar(tablas);
    const mes = await fetchCalendarMonthOrThrow(Number(PASADO.slice(0, 4)), Number(PASADO.slice(5, 7)), { first: VENTANA.from, last: VENTANA.to });
    const mios = diasDelCalendario(v.asignaciones, v.sueltas);
    for (const [fecha, dia] of mes.days) {
      const mio = mios.get(fecha);
      const claves = (d: typeof dia | undefined) => ({
        sesiones: (d?.assignments ?? []).map((a) => [a.id, a.status, a.discipline_code, a.title, a.planned, a.planned_tss, a.compliance, a.compliance_pct, a.primary_match?.id ?? null]),
        sueltas: (d?.loose_activities ?? []).map((a) => [a.id, a.discipline_code, a.moving_time_s, a.distance_m]),
      });
      expect(claves(mio)).toEqual(claves(dia));
    }
    expect(mes.days.size).toBeGreaterThan(0);
  });

  it("la emparejada con una sesión de fuera de la ventana no se casa ni queda suelta", async () => {
    instalar({ intervals_activities: { data: [actividad("i9", HOY, "Run", { matched_assignment_id: "de-otra-semana" })], error: null } });
    const v = await fetchVentanaOrThrow(VENTANA);
    expect(v.sueltas).toEqual([]);
    expect(v.actividades?.map((a) => a.id)).toEqual(["i9"]);
  });

  it("si fallan las actividades llega el plan, y se sabe que no se leyeron", async () => {
    instalar({ workout_assignments: { data: SESIONES, error: null }, intervals_activities: { data: null, error: { message: "boom" } } });
    const v = await fetchVentanaOrThrow(VENTANA);
    expect(v.asignaciones).toHaveLength(3);
    expect(v.actividades).toBeNull();
    expect(v.tramo).toBeUndefined();
  });

  it("si fallan las sesiones, lanza: no es una semana en blanco", async () => {
    instalar({ workout_assignments: { data: null, error: { message: "boom" } } });
    await expect(fetchVentanaOrThrow(VENTANA)).rejects.toThrow("boom");
  });
});
