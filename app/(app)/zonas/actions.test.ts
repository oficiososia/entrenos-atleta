import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * /zonas tiene dos caminos que no se mezclan (2026-10-11):
 *   · la FC es del atleta → `athlete_physiology`, upsert PARCIAL;
 *   · el umbral (FTP, ritmo, CSS) es de su entrenador → PROPUESTA por RPC,
 *     comparando con el umbral VIGENTE, nunca escribiendo physiology.
 *
 * Y se conserva la propiedad de siempre: si la lectura previa falla, no se
 * escribe ni se propone nada.
 *
 * El cliente de Supabase es un doble mínimo: `from().select().eq()
 * .maybeSingle()` devuelve lo que diga cada test, `upsert` y `rpc` se espían,
 * y las zonas vigentes las da un `getAthleteZones` falso.
 */

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/actividades/metrics-backfill", () => ({
  backfillTssForAthlete: vi.fn(async () => ({
    updated: 3,
    skipped: 0,
    unscored: 0,
    blocked: 0,
  })),
}));
vi.mock("@/lib/athlete/zones-queries", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/athlete/zones-queries")>();
  return { ...real, getAthleteZones: vi.fn() };
});

import {
  saveAthletePhysiology,
  applyEstimatedMaxHr,
  applyModeledFtp,
} from "@/app/(app)/zonas/actions";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { backfillTssForAthlete } from "@/lib/actividades/metrics-backfill";
import { getAthleteZones } from "@/lib/athlete/zones-queries";

type Lectura = {
  data: Record<string, number | null> | null;
  error: { message: string; code?: string } | null;
};

const TIMEOUT = {
  code: "57014",
  message: "canceling statement due to statement timeout",
};

/** physiology de f9c8… el 2026-10-11: 193 W y 3:40/km que escribió el atleta. */
const FILA = { ftp_watts: 193, threshold_hr: null, max_hr: null };

/**
 * Las zonas VIGENTES de f9c8…: natación 70 (suya), bici 5,20 W/kg y carrera
 * 200 s/km (nivel N8), 72,5 kg → 377 W. Solo importan los umbrales.
 */
const VIGENTE = [
  { disciplineId: 1, disciplineKind: "natacion", thresholdPaceSeconds: 70, thresholdCyclingDecimal: null, thresholdSource: "athlete", thresholdUpdatedAt: null, zones: [], thresholdWatts: null, wattZones: [] },
  { disciplineId: 2, disciplineKind: "ciclismo", thresholdPaceSeconds: null, thresholdCyclingDecimal: 5.2, thresholdSource: "level", thresholdUpdatedAt: null, zones: [], thresholdWatts: 377, wattZones: [] },
  { disciplineId: 3, disciplineKind: "carrera", thresholdPaceSeconds: 200, thresholdCyclingDecimal: null, thresholdSource: "level", thresholdUpdatedAt: null, zones: [], thresholdWatts: null, wattZones: [] },
] as unknown as NonNullable<Awaited<ReturnType<typeof getAthleteZones>>>;

const upsert = vi.fn<
  (fila: Record<string, unknown>, opciones?: unknown) => Promise<{ error: null }>
>(async () => ({ error: null }));
const rpc = vi.fn<
  (fn: string, args: Record<string, unknown>) => Promise<{ error: { message: string } | null }>
>(async () => ({ error: null }));

function clienteCon(lectura: Lectura) {
  const builder = {
    select: () => builder,
    eq: () => builder,
    maybeSingle: async () => lectura,
    upsert,
  };
  return { from: () => builder, rpc };
}

function usar(lectura: Lectura) {
  vi.mocked(createClient).mockResolvedValue(
    clienteCon(lectura) as unknown as Awaited<ReturnType<typeof createClient>>,
  );
}

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  upsert.mockClear();
  rpc.mockClear();
  vi.mocked(backfillTssForAthlete).mockClear();
  vi.mocked(getAthleteZones).mockResolvedValue(VIGENTE);
  vi.mocked(requireAthlete).mockResolvedValue({
    id: "atleta-1",
    user_id: "user-1",
    body_weight_kg: 72.5,
  } as unknown as Awaited<ReturnType<typeof requireAthlete>>);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("saveAthletePhysiology", () => {
  it("EL CASO DE f9c8…: 193 W y 3:40 que ya estaban en physiology SE PROPONEN — el entrenador no los tenía", async () => {
    usar({ data: FILA, error: null });

    // El atleta guarda lo mismo que tenía. Antes se comparaba con su propia
    // fila de physiology: «no cambia nada» → 0 propuestas, para siempre.
    const res = await saveAthletePhysiology(
      null,
      form({ ftp_watts: "193", threshold_pace: "3:40", css_swim: "1:10", threshold_hr: "", max_hr: "" }),
    );

    expect(res).toMatchObject({ ok: true, propuestas: ["carrera", "ciclismo"] });
    const enviadas = rpc.mock.calls.map((c) => c[1]);
    expect(enviadas).toEqual([
      expect.objectContaining({ p_discipline_id: 3, p_pace_seconds: 220 }),
      expect.objectContaining({ p_discipline_id: 2, p_cycling_decimal: 2.66 }),
    ]);
    // La natación coincide con su entrenador (70): no se propone.
    expect(enviadas.some((a) => a.p_discipline_id === 1)).toBe(false);
  });

  it("el umbral NUNCA se escribe en physiology: solo la FC, y solo si cambia", async () => {
    usar({ data: FILA, error: null });

    await saveAthletePhysiology(
      null,
      form({ ftp_watts: "260", threshold_pace: "3:40", css_swim: "1:10", threshold_hr: "166", max_hr: "189" }),
    );

    expect(upsert).toHaveBeenCalledTimes(1);
    const fila = upsert.mock.calls[0][0];
    expect(fila).toEqual({
      athlete_id: "atleta-1",
      threshold_hr: 166,
      max_hr: 189,
      updated_by: "user-1",
    });
    // La FC umbral mueve el hrTSS: se recalcula.
    expect(backfillTssForAthlete).toHaveBeenCalledTimes(1);
  });

  it("si la RPC falla SE DICE (antes: console.warn y «guardado»)", async () => {
    usar({ data: FILA, error: null });
    rpc.mockResolvedValueOnce({ error: { message: "permission denied" } });

    const res = await saveAthletePhysiology(
      null,
      form({ ftp_watts: "", threshold_pace: "3:40", css_swim: "", threshold_hr: "", max_hr: "" }),
    );

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toContain("ritmo umbral");
    expect(res.error).toContain("permission denied");
  });

  it("FTP cambiado sin peso: no se pierde en silencio, se avisa", async () => {
    usar({ data: FILA, error: null });
    vi.mocked(requireAthlete).mockResolvedValue({
      id: "atleta-1",
      user_id: "user-1",
      body_weight_kg: null,
    } as unknown as Awaited<ReturnType<typeof requireAthlete>>);

    const res = await saveAthletePhysiology(
      null,
      form({ ftp_watts: "260", threshold_pace: "", css_swim: "", threshold_hr: "", max_hr: "" }),
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.avisos[0]).toMatch(/peso/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("si la lectura previa falla, no guarda ni propone nada", async () => {
    usar({ data: null, error: TIMEOUT });

    const res = await saveAthletePhysiology(
      null,
      form({ ftp_watts: "260", threshold_pace: "4:10", css_swim: "1:33", threshold_hr: "166", max_hr: "189" }),
    );

    expect(res.ok).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("si no se pueden leer las zonas vigentes, tampoco", async () => {
    usar({ data: FILA, error: null });
    vi.mocked(getAthleteZones).mockResolvedValueOnce(null);

    const res = await saveAthletePhysiology(
      null,
      form({ ftp_watts: "260", threshold_pace: "4:10", css_swim: "1:33", threshold_hr: "166", max_hr: "189" }),
    );

    expect(res.ok).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("applyEstimatedMaxHr", () => {
  it("si la lectura previa falla, no escribe nada", async () => {
    usar({ data: null, error: TIMEOUT });

    const res = await applyEstimatedMaxHr(190, 170);

    expect(res.ok).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(backfillTssForAthlete).not.toHaveBeenCalled();
  });

  it("escribe SOLO la FC (conserva su FC umbral si no la cambia) y recalcula el TSS", async () => {
    usar({ data: { threshold_hr: 165 }, error: null });

    const res = await applyEstimatedMaxHr(190, null);

    expect(res.ok).toBe(true);
    expect(upsert.mock.calls[0][0]).toEqual({
      athlete_id: "atleta-1",
      threshold_hr: 165,
      max_hr: 190,
      updated_by: "user-1",
    });
    expect(backfillTssForAthlete).toHaveBeenCalledTimes(1);
  });
});

describe("applyModeledFtp", () => {
  it("PROPONE el FTP modelado y no toca physiology", async () => {
    usar({ data: FILA, error: null });

    const res = await applyModeledFtp(262.4);

    expect(res).toMatchObject({ ok: true, propuestas: ["ciclismo"] });
    expect(upsert).not.toHaveBeenCalled();
    expect(rpc.mock.calls[0][1]).toMatchObject({
      p_discipline_id: 2,
      p_cycling_decimal: 3.61,
      p_source: "athlete_modeled_ftp",
    });
  });

  it("si la lectura previa falla, no propone nada", async () => {
    usar({ data: null, error: TIMEOUT });

    const res = await applyModeledFtp(262);

    expect(res.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});
