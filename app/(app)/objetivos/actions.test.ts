/**
 * Auditoría 13-dic-2026: las acciones de objetivos validan el id como uuid y
 * nunca devuelven el `error.message` de Postgres.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "atleta-1", user_id: "u1" })) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createGoalEvent, deleteGoalEvent, updateGoalEvent } from "@/app/(app)/objetivos/actions";
import { createClient } from "@/lib/supabase/server";

const RECHAZO = { code: "23514", message: 'new row for relation "athlete_goal_events" violates check constraint "x"' };
let llamadas = 0;

function usar(resultado: { error: unknown }) {
  llamadas = 0;
  const b: Record<string, unknown> = {
    insert: () => (llamadas++, Promise.resolve(resultado)),
    update: () => (llamadas++, b),
    delete: () => (llamadas++, b),
    eq: () => Promise.resolve(resultado),
  };
  vi.mocked(createClient).mockResolvedValue({ from: () => b } as unknown as Awaited<ReturnType<typeof createClient>>);
}

function formulario(): FormData {
  const f = new FormData();
  f.set("name", "Triatlón de Sevilla");
  f.set("event_date", "2027-04-11");
  f.set("priority", "A");
  return f;
}

beforeEach(() => usar({ error: null }));

describe("objetivos: errores sin Postgres e ids validados", () => {
  it("crear, cambiar y borrar con rechazo de la base: texto fijo", async () => {
    usar({ error: RECHAZO });
    const id = "11111111-1111-4111-8111-111111111111";
    for (const r of [await createGoalEvent(formulario()), await updateGoalEvent(id, formulario()), await deleteGoalEvent(id)]) {
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error).not.toContain("athlete_goal_events");
        expect(r.error).not.toContain("constraint");
      }
    }
  });

  it("un id que no es uuid no llega a la base", async () => {
    usar({ error: null });
    await expect(updateGoalEvent("1 or 1=1", formulario())).resolves.toEqual({ ok: false, error: "Falta id del evento." });
    await expect(deleteGoalEvent("abc")).resolves.toEqual({ ok: false, error: "Falta id del evento." });
    expect(llamadas).toBe(0);
  });

  it("con un uuid y sin error, sigue funcionando", async () => {
    await expect(deleteGoalEvent("11111111-1111-4111-8111-111111111111")).resolves.toEqual({ ok: true });
  });
});
