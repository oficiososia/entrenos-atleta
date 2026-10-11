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

import { fetchPairingCandidates } from "@/app/(app)/strava/pair-actions";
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

function usar(porTabla: Record<string, Resultado>) {
  const builder = (tabla: string) => {
    const b: Record<string, unknown> = {
      select: () => b,
      eq: () => b,
      gte: () => b,
      lte: () => b,
      in: () => b,
      order: () => b,
      then: (ok: (v: Resultado) => unknown, ko: (e: unknown) => unknown) =>
        Promise.resolve(porTabla[tabla]).then(ok, ko),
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
        data: [{ matched_assignment_id: "asig-1" }],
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
});
