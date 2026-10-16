import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `getMmpForAthlete` ya no se traga el fallo de lectura: antes devolvía una
 * curva a ceros, la misma que «no hay datos», y /analitica decía «Aún no hay
 * datos suficientes». Ahora devuelve el contrato de la curva del entrenador
 * (`LecturaCurvaDePotencia`): `ok: false` con el error, o cada periodo con sus
 * salidas de ciclismo y cuántas traían potencia.
 *
 * La lectura de actividades se sustituye; la cuenta (`curvaDelRango`) es la real.
 */
const { leerActividades } = vi.hoisted(() => ({ leerActividades: vi.fn() }));

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/strava/client", () => ({ getAccessToken: vi.fn() }));
vi.mock("@/lib/actividades/leer", () => ({ leerActividades }));

import type { Actividad } from "@/lib/actividades/fusion";
import { getMmpForAthlete } from "./cached-queries";

const constante = (w: number, s: number) => Array.from({ length: s }, () => w);

function act(id: string, dia: string, sport: string, watts?: number[]): Actividad {
  return {
    id,
    start_date_local: `${dia}T08:00:00+00:00`,
    sport_type: sport,
    trainingpeaks_id: null,
    detalle: { streams: watts ? { bucket_s: 1, sampled_at_s: watts.map((_, i) => i), watts } : null },
  } as unknown as Actividad;
}

// Hoy = 16-oct-2026 → actual: 19-jul…16-oct (90 días); anterior: 20-abr…18-jul.
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-16T10:00:00Z"));
  leerActividades.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("getMmpForAthlete", () => {
  it("un fallo de lectura es ok:false con el error, y se registra (no una curva a ceros)", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    leerActividades.mockResolvedValue({ ok: false, error: "statement timeout" });

    const r = await getMmpForAthlete("a-error", 90);

    expect(r).toEqual({ ok: false, error: "statement timeout" });
    expect(consola).toHaveBeenCalledWith("[getMmpForAthlete]", "statement timeout");
  });

  it("una sola lectura con streams desde el primer día del periodo anterior", async () => {
    leerActividades.mockResolvedValue({ ok: true, actividades: [] });
    await getMmpForAthlete("a-lectura", 90);
    expect(leerActividades).toHaveBeenCalledTimes(1);
    expect(leerActividades.mock.calls[0][1]).toEqual({
      athleteIds: ["a-lectura"],
      desde: "2026-04-20",
      detalle: ["streams"],
    });
  });

  it("sin salidas de ciclismo: ok, con 0 salidas (la carrera no cuenta)", async () => {
    leerActividades.mockResolvedValue({
      ok: true,
      actividades: [act("c1", "2026-10-01", "Run", constante(300, 600))],
    });
    const r = await getMmpForAthlete("a-sin-salidas", 90);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.actual).toMatchObject({ salidas: 0, conPotencia: 0 });
    expect(r.actual.puntos.every((p) => p.max_watts === 0)).toBe(true);
  });

  it("salidas sin potencia: se cuentan, ninguna con potencia", async () => {
    leerActividades.mockResolvedValue({
      ok: true,
      actividades: [
        act("r1", "2026-10-01", "Ride"),
        act("r2", "2026-10-05", "Ride", constante(0, 600)), // stream de vatios a cero
      ],
    });
    const r = await getMmpForAthlete("a-sin-potencia", 90);
    expect(r.ok && r.actual).toMatchObject({ salidas: 2, conPotencia: 0 });
  });

  it("con datos: cada salida en su periodo, los dos extremos incluidos", async () => {
    leerActividades.mockResolvedValue({
      ok: true,
      actividades: [
        act("hoy", "2026-10-16", "Ride", constante(250, 1200)),
        act("primero", "2026-07-19", "VirtualRide", constante(200, 1200)),
        act("ultimo-anterior", "2026-07-18", "Ride", constante(300, 1200)),
        act("primero-anterior", "2026-04-20", "Ride"),
      ],
    });
    const r = await getMmpForAthlete("a-datos", 90);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.actual).toMatchObject({ salidas: 2, conPotencia: 2, primera: "2026-07-19" });
    expect(r.actual.puntos.find((p) => p.duration_s === 1200)).toMatchObject({
      max_watts: 250,
      achieved_in_activity_id: "hoy",
    });
    expect(r.anterior).toMatchObject({ salidas: 2, conPotencia: 1 });
    expect(r.anterior?.puntos.find((p) => p.duration_s === 1200)?.max_watts).toBe(300);
  });
});
