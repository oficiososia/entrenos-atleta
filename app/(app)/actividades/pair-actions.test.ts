import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * `fetchPairingCandidates` hace DOS lecturas: los entrenos cercanos y cuáles de
 * ellos ya tienen actividad emparejada. Antes la segunda se desestructuraba sin
 * mirar `error`: si fallaba, todos los entrenos salían como libres y el atleta
 * podía emparejar con uno que ya estaba cogido. Y si fallaba la primera, el
 * modal decía «no hay entrenos asignados» a quien sí los tenía.
 */

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { fetchPairingCandidates, manuallyPairActivity } from "@/app/(app)/actividades/pair-actions";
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
      intervals_activities: { data: null, error: TIMEOUT },
    });

    const r = await fetchPairingCandidates("2026-10-10");

    expect(r.ok).toBe(false);
  });

  it("con las dos lecturas buenas marca los ya emparejados", async () => {
    usar({
      workout_assignments: { data: [ASIGNACION], error: null },
      intervals_activities: {
        data: [{ id: "i9", athlete_id: "atleta-1", start_date_local: "2026-10-10T08:00:00+00:00", matched_assignment_id: "asig-1" }],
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

describe("fetchPairingCandidates — filtra por el atleta por donde de verdad cuelga", () => {
  it("NO por `workout_assignments.athlete_id` (no existe: 42703 en cada apertura), sino por su plan", async () => {
    usar({
      workout_assignments: { data: [ASIGNACION], error: null },
      intervals_activities: { data: [], error: null },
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

  it("rechaza un id que no es de intervals.icu (solo dígitos) sin tocar ninguna tabla", async () => {
    const from = vi.fn();
    vi.mocked(createClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof createClient>>);

    const r = await manuallyPairActivity("15500000001", "asig-1");

    expect(r.ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("manuallyPairActivity — descasar a mano se queda descasada", () => {
  it("escribe `manual_pair = true` sin sesión: ni la base ni el casado al leer la vuelven a casar sola", async () => {
    const parches: unknown[] = [];
    const rpc = vi.fn();
    const b: Record<string, unknown> = {
      update: (p: unknown) => {
        parches.push(p);
        return b;
      },
      eq: () => b,
      select: () => Promise.resolve({ data: [{ id: "i201822434" }], error: null }),
    };
    vi.mocked(createClient).mockResolvedValue({ from: () => b, rpc } as unknown as Awaited<ReturnType<typeof createClient>>);

    const r = await manuallyPairActivity("i201822434", null);

    expect(r.ok).toBe(true);
    expect(parches).toEqual([{ matched_assignment_id: null, manual_pair: true }]);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("manuallyPairActivity — la sesión es un uuid y el error no filtra Postgres (auditoría 13-dic)", () => {
  function cliente(resultado: { data: unknown; error: unknown }) {
    const parches: unknown[] = [];
    const b: Record<string, unknown> = {
      update: (p: unknown) => {
        parches.push(p);
        return b;
      },
      eq: () => b,
      select: () => Promise.resolve(resultado),
    };
    vi.mocked(createClient).mockResolvedValue({ from: () => b } as unknown as Awaited<ReturnType<typeof createClient>>);
    return parches;
  }

  it("una sesión que no es uuid se rechaza sin tocar la base", async () => {
    const parches = cliente({ data: [{ id: "i1" }], error: null });
    for (const malo of ["asig-1", "' or 1=1 --", "00000000-0000-0000-0000-00000000000Z", 42 as unknown as string]) {
      await expect(manuallyPairActivity("i201822434", malo)).resolves.toEqual({
        ok: false,
        error: "No se pudo guardar el emparejamiento de esta actividad.",
      });
    }
    expect(parches).toEqual([]);
  });

  it("un rechazo de la base no devuelve su mensaje", async () => {
    cliente({ data: null, error: { code: "42501", message: 'new row violates row-level security policy for table "intervals_activities"' } });
    const r = await manuallyPairActivity("i201822434", "11111111-1111-4111-8111-111111111111");
    expect(r).toEqual({ ok: false, error: "No se pudo guardar el emparejamiento de esta actividad." });
  });
});
