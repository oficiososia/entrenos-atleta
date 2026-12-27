import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * QUÉ DICE «TU SESIÓN» SEGÚN EL DÍA (27-dic-2026). La regla: «Descanso» solo si
 * no consta que entrenara, y la sesión pendiente siempre antes que lo demás.
 */
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh() {}, push() {}, replace() {}, prefetch() {} }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/(app)/actions", () => ({ updateAssignmentStatus: vi.fn(), submitAssignmentFeedback: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
const proximo = vi.hoisted(() => vi.fn());
vi.mock("@/lib/athlete/queries", () => ({ fetchNextScheduledDate: proximo }));

import { todayIso, weekIsosOf } from "@/lib/athlete/agenda";
import { actividadesSinContar } from "@/lib/athlete/lo-hecho";
import type { ActividadLite, AthleteAssignment } from "@/lib/athlete/queries";
import { lunesDeLaDireccion } from "@/lib/athlete/semana-url";

import { HoyEmpty } from "./hoy-empty";
import type { EstadoDeLosDatos } from "@/lib/athlete/resumen-semanal";
import { HoyScreen } from "./hoy-screen";
import { HechoAdemas, HechoSinSesion } from "./lo-hecho";
import { buildHoyView } from "./view-model";

const HOY = "2026-12-27";
const SEMANA = weekIsosOf(HOY);

const sesion = (over: Partial<AthleteAssignment> = {}): AthleteAssignment => ({
  id: "s1",
  scheduled_date: HOY,
  scheduled_time: null,
  status: "planned",
  athlete_feedback: null,
  athlete_rpe: null,
  athlete_feeling: null,
  title: "Series en la pista",
  tipo: null,
  discipline_code: "carrera",
  description: "",
  structure: null,
  strength: [],
  bloques: null,
  planned: { distance_m: 10_000, duration_s: 3600 },
  planned_tss: null,
  sin_datos_del_reloj: false,
  actividades_emparejadas: [],
  compliance: { kind: "pending", pct: null, basis: null },
  ...over,
});
const act = (id: string, name: string, dia = `${HOY}T07:20:00`): ActividadLite =>
  ({ id, name, sport_type: "Swim", start_date_local: dia, distance_m: 1900, moving_time_s: 2460, sin_hora: false }) as ActividadLite;

/** Lo que monta `SesionDeHoy` (app/(app)/page.tsx) con esas sesiones y esas actividades. */
function dia(sesiones: AthleteAssignment[], actividades: ActividadLite[] | null, datos?: EstadoDeLosDatos): string {
  const view = buildHoyView({ assignments: sesiones, micro: null, todayIso: HOY, focusIso: HOY });
  const hecho = actividadesSinContar(HOY, actividades ?? [], sesiones);
  return renderToStaticMarkup(
    <HoyScreen
      view={view}
      sinSesion={hecho.length > 0 ? <HechoSinSesion actividades={hecho} fecha={HOY} hoy={HOY} /> : undefined}
      hecho={view.hero ? <HechoAdemas actividades={hecho} rotulo="Hecho hoy" /> : null}
      actividadesSinLeer={actividades === null}
      datos={datos}
    />,
  );
}

describe("«Tu sesión» según el día", () => {
  it("descanso: nada programado y nada hecho", () => {
    const html = dia([], []);
    expect(html).toContain("Descanso</h3>");
    expect(html).toContain('href="/actividades?subir=1"');
  });

  it("entrenó sin plan: su actividad y nunca «Descanso»", () => {
    const html = dia([], [act("i1", "Nado con Iñaki")]);
    expect(html).toContain("Nado con Iñaki");
    expect(html).not.toMatch(/Descans/);
  });

  it("si las actividades no se pudieron leer, no se dice que descansó", () => {
    const html = dia([], null);
    expect(html).toContain("Sin sesión</h3>");
    expect(html).toContain("No hemos podido leer tus actividades");
    expect(html).not.toMatch(/Descans/);
  });

  it("si pueden faltar actividades, tampoco: hasta cuándo hay y nada de «Descanso»", () => {
    const html = dia([], [], { tipo: "callado", ultima: "2026-12-20" });
    expect(html).toContain("Sin sesión</h3>");
    expect(html).toContain("No nos ha llegado ninguna actividad desde el 20 dic: si has entrenado, aquí no sale.");
    expect(html).not.toMatch(/Descans/);
    expect(dia([], [], { tipo: "ninguna" })).toContain("No nos consta ninguna actividad reciente: si has entrenado");
  });

  it("pendiente y otra cosa hecha: la sesión primero, con sus botones", () => {
    const html = dia([sesion()], [act("i1", "Nado con Iñaki")]);
    const orden = ["Series en la pista", "Hecho según el plan", "Hecho hoy", "Nado con Iñaki"].map((t) => html.indexOf(t));
    expect(orden.every((n) => n >= 0)).toBe(true);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
  });

  it("hecha con su actividad: no sale dos veces", () => {
    const suya = act("i1", "La de la sesión");
    const html = dia([sesion({ status: "completed", actividades_emparejadas: [{ activity: suya }] as never })], [suya]);
    expect(html).not.toContain("Hecho hoy");
  });
});

describe("una semana sin plan", () => {
  it("sin nada hecho está en blanco; con algo hecho, solo sin plan", async () => {
    proximo.mockResolvedValue({ ok: true, iso: null });
    expect(renderToStaticMarkup(await HoyEmpty({ todayIso: HOY, semana: SEMANA }))).toContain("Semana en blanco");
    const html = renderToStaticMarkup(await HoyEmpty({ todayIso: HOY, semana: SEMANA, haEntrenado: true }));
    expect(html).toContain("Semana sin plan");
    expect(html).not.toContain("Semana en blanco");
  });
});

describe("pasada la medianoche en Madrid", () => {
  afterEach(() => vi.useRealTimers());

  it("a las 00:10 del lunes ya es otro día y otra semana, aunque en UTC sea domingo", () => {
    vi.useFakeTimers({ now: new Date("2026-12-27T23:10:00Z") });
    const hoy = todayIso();
    expect(hoy).toBe("2026-12-28");
    expect(lunesDeLaDireccion(undefined, hoy)).toBe("2026-12-28");
    const as = [act("ayer", "Rodaje de ayer", "2026-12-27T21:00:00"), act("ahora", "Rodillo", "2026-12-28T00:03:00")];
    expect(actividadesSinContar(hoy, as, []).map((a) => a.id)).toEqual(["ahora"]);
  });
});
