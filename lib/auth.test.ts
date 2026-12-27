import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Qué hace la app cuando NO hay atleta, según por qué (26-dic-2026, SAL-02):
 * sin sesión → /login; con sesión y sin ficha → /sin-vincular; y si la lectura
 * de la base FALLA, un error de verdad (antes acababa en /sin-vincular, que le
 * decía al atleta que su cuenta no estaba vinculada). Los que preguntan sin
 * exigir (`getCurrentAthlete`, `currentAthleteIdOrNull`) siguen con `null`.
 *
 * `React.cache` fuera de un render de servidor no memoiza: que sea UNA lectura
 * por petición se ve en las medidas, no aquí.
 */

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
// Como en Next: `redirect` corta lanzando.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((a: string) => {
    throw new Error(`REDIRECT ${a}`);
  }),
}));

import { createClient } from "@/lib/supabase/server";
import { currentAthleteIdOrNull, getCurrentAthlete, requireAthlete } from "./auth";

const FICHA = { id: "ath-1", user_id: "u-1", first_name: "Lucía" };

function montar(sesion: string | null, ficha: { data: unknown; error: { message: string } | null }) {
  const maybeSingle = vi.fn(async () => ficha);
  const from = vi.fn((tabla: string) => {
    void tabla;
    return { select: () => ({ eq: () => ({ maybeSingle }) }) };
  });
  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getClaims: async () => ({ data: sesion ? { claims: { sub: sesion } } : null, error: null }),
      getUser: async () => ({ data: { user: null } }),
    },
    from,
  } as unknown as Awaited<ReturnType<typeof createClient>>);
  return { from };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("requireAthlete", () => {
  it("con ficha: la devuelve, con una sola lectura de `athletes`", async () => {
    const { from } = montar("u-1", { data: FICHA, error: null });
    expect(await requireAthlete()).toEqual(FICHA);
    expect(from.mock.calls).toEqual([["athletes"]]);
  });

  it("las notas privadas del entrenador no salen de la lectura (ni a pantallas ni a «mis datos»)", async () => {
    montar("u-1", { data: { ...FICHA, coach_notes: "privada" }, error: null });
    expect(await requireAthlete()).toEqual(FICHA);
    expect(await getCurrentAthlete()).toEqual(FICHA);
  });

  it("sin sesión: a /login, sin leer `athletes`", async () => {
    const { from } = montar(null, { data: null, error: null });
    await expect(requireAthlete()).rejects.toThrow("REDIRECT /login");
    expect(from).not.toHaveBeenCalled();
  });

  it("con sesión y sin ficha: a /sin-vincular", async () => {
    montar("u-1", { data: null, error: null });
    await expect(requireAthlete()).rejects.toThrow("REDIRECT /sin-vincular");
  });

  it("si la lectura falla: un error de verdad, no «Cuenta sin vincular»", async () => {
    montar("u-1", { data: null, error: { message: "canceling statement due to statement timeout" } });
    await expect(requireAthlete()).rejects.toThrow("No se ha podido leer la ficha del atleta");
  });
});

describe("getCurrentAthlete y currentAthleteIdOrNull: no exigen, preguntan", () => {
  it("con ficha: la ficha y su id", async () => {
    montar("u-1", { data: FICHA, error: null });
    expect(await getCurrentAthlete()).toEqual(FICHA);
    expect(await currentAthleteIdOrNull()).toBe("ath-1");
  });

  it.each([
    ["sin sesión", null, { data: null, error: null }],
    ["sin ficha", "u-1", { data: null, error: null }],
    ["con la lectura fallida", "u-1", { data: null, error: { message: "timeout" } }],
  ])("%s: `null`, sin lanzar", async (_caso, sesion, ficha) => {
    montar(sesion, ficha);
    expect(await getCurrentAthlete()).toBeNull();
    expect(await currentAthleteIdOrNull()).toBeNull();
  });
});
