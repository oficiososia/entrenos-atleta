import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * `fetchPairingCandidates` hace DOS lecturas: los entrenos cercanos y cuáles de
 * ellos ya tienen actividad emparejada. Antes la segunda se desestructuraba sin
 * mirar `error`: si fallaba, todos los entrenos salían como libres y el atleta
 * podía emparejar con uno que ya estaba cogido. Y si fallaba la primera, el
 * modal decía «no hay entrenos asignados» a quien sí los tenía.
 */

vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { fetchPairingCandidates, manuallyPairActivity } from "@/app/(app)/strava/pair-actions";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Resultado = { data: unknown; error: { message: string } | null };

const TIMEOUT = { message: "canceling statement due to statement timeout" };

const ASIGNACION = {
  id: "asig-1",
  scheduled_date: "2026-10-10",
  scheduled_time: null,
  workouts: null,
  workout_sessions: { name: "Rodaje", disciplines: { code: "carrera" } },
};

const filtros: Array<{ tabla: string; col: string; val: unknown }> = [];

function usar(porTabla: Record<string, Resultado>) {
  filtros.length = 0;
  const builder = (tabla: string) => {
    const b: Record<string, unknown> = {
      select: () => b,
      eq: (col: string, val: unknown) => {
        filtros.push({ tabla, col, val });
        return b;
      },
      gte: () => b,
      lte: () => b,
      in: () => b,
      order: () => b,
      range: () => b,
      limit: () => b,
      then: (ok: (v: Resultado) => unknown, ko: (e: unknown) => unknown) =>
        Promise.resolve(porTabla[tabla] ?? { data: [], error: null }).then(ok, ko),
    };
    return b;
  };
  vi.mocked(createClient).mockResolvedValue({
    from: builder,
  } as unknown as Awaited<ReturnType<typeof createClient>>);
}

beforeEach(() => {
  vi.mocked(requireAthlete).mockResolvedValue({
    id: "atleta-1",
  } as unknown as Awaited<ReturnType<typeof requireAthlete>>);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("fetchPairingCandidates", () => {
  it("si falla la lectura de entrenos, es un fallo y no «no hay entrenos»", async () => {
    usar({ workout_assignments: { data: null, error: TIMEOUT } });

    const r = await fetchPairingCandidates("2026-10-10");

    expect(r.ok).toBe(false);
  });

  it("si falla la lectura de emparejados, NO los da todos por libres", async () => {
    usar({
      workout_assignments: { data: [ASIGNACION], error: null },
      strava_activities: { data: null, error: TIMEOUT },
    });

    const r = await fetchPairingCandidates("2026-10-10");

    expect(r.ok).toBe(false);
  });

  it("con las dos lecturas buenas marca los ya emparejados", async () => {
    usar({
      workout_assignments: { data: [ASIGNACION], error: null },
      strava_activities: {
        data: [{ id: 5, athlete_id: "atleta-1", start_date_local: "2026-10-10T08:00:00+00:00", matched_assignment_id: "asig-1" }],
        error: null,
      },
    });

    const r = await fetchPairingCandidates("2026-10-10");

    expect(r).toEqual({
      ok: true,
      candidates: [
        expect.objectContaining({ id: "asig-1", title: "Rodaje", is_taken: true }),
      ],
    });
  });

  it("una sesión tomada por una actividad que SOLO llega por intervals.icu también sale ocupada", async () => {
    usar({
      workout_assignments: { data: [ASIGNACION], error: null },
      intervals_activities: {
        data: [{ id: "i9", athlete_id: "atleta-1", start_date_local: "2026-10-10T08:00:00+00:00", matched_strava_id: null, matched_assignment_id: "asig-1" }],
        error: null,
      },
    });

    const r = await fetchPairingCandidates("2026-10-10");

    expect(r.ok && r.candidates[0].is_taken).toBe(true);
  });
});

describe("fetchPairingCandidates — filtra por el atleta por donde de verdad cuelga", () => {
  it("NO por `workout_assignments.athlete_id` (no existe: 42703 en cada apertura), sino por su plan", async () => {
    usar({
      workout_assignments: { data: [ASIGNACION], error: null },
      strava_activities: { data: [], error: null },
    });

    await fetchPairingCandidates("2026-10-10");

    const deAsignaciones = filtros.filter((f) => f.tabla === "workout_assignments");
    expect(deAsignaciones.map((f) => f.col)).not.toContain("athlete_id");
    expect(deAsignaciones).toContainEqual({
      tabla: "workout_assignments",
      col: "microcycles.mesocycles.periodizations.athlete_id",
      val: "atleta-1",
    });
  });
});

describe("manuallyPairActivity — una sesión de TrainingPeaks nunca se empareja", () => {
  it("rechaza un id `tp-…` sin tocar ninguna tabla: es anterior al plan y no marca «hecho»", async () => {
    const from = vi.fn();
    vi.mocked(createClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof createClient>>);

    const r = await manuallyPairActivity("tp-00000000-0000-0000-0000-000000000001", "asig-1");

    expect(r.ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});
