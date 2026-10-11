import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Las tres acciones de /zonas leen la fila de `athlete_physiology` ANTES de
 * escribirla. Lo que se protege aquí es una sola propiedad: si esa lectura
 * falla, NO se escribe nada.
 *
 * Antes se desestructuraba `{ data }` sin mirar `error`, así que un timeout
 * dejaba `data = null` —lo mismo que «no tiene fila»— y el upsert de
 * `applyEstimatedMaxHr` / `applyModeledFtp` escribía `null` sobre el FTP, el
 * ritmo umbral y la CSS que el atleta sí tenía. Borraba sus umbrales por
 * aplicar una sugerencia.
 *
 * El cliente de Supabase es un doble mínimo: `from().select().eq()
 * .maybeSingle()` devuelve lo que diga cada test, y `upsert` se espía.
 */

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/strava/metrics-backfill", () => ({
  backfillTssForAthlete: vi.fn(async () => ({
    updated: 3,
    skipped: 0,
    unscored: 0,
    blocked: 0,
  })),
}));

import {
  saveAthletePhysiology,
  applyEstimatedMaxHr,
  applyModeledFtp,
} from "@/app/(app)/zonas/actions";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { backfillTssForAthlete } from "@/lib/strava/metrics-backfill";

type Lectura = {
  data: Record<string, number | null> | null;
  error: { message: string; code?: string } | null;
};

const TIMEOUT = {
  code: "57014",
  message: "canceling statement due to statement timeout",
};

const FILA = {
  ftp_watts: 250,
  threshold_hr: 165,
  max_hr: 188,
  threshold_pace_s_per_km: 255,
  css_swim_s_per_100m: 95,
};

const upsert = vi.fn<
  (fila: Record<string, unknown>, opciones?: unknown) => Promise<{ error: null }>
>(async () => ({ error: null }));
const rpc = vi.fn(async () => ({ error: null }));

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
  vi.mocked(requireAthlete).mockResolvedValue({
    id: "atleta-1",
    user_id: "user-1",
    body_weight_kg: 70,
  } as unknown as Awaited<ReturnType<typeof requireAthlete>>);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("applyEstimatedMaxHr", () => {
  it("EL CASO CLAVE: si la lectura previa falla, no escribe nada", async () => {
    usar({ data: null, error: TIMEOUT });

    const res = await applyEstimatedMaxHr(190, 170);

    expect(res.ok).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(backfillTssForAthlete).not.toHaveBeenCalled();
  });

  it("con la lectura buena, conserva los umbrales que no toca", async () => {
    usar({ data: FILA, error: null });

    const res = await applyEstimatedMaxHr(190, null);

    expect(res.ok).toBe(true);
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0][0]).toMatchObject({
      ftp_watts: 250,
      threshold_hr: 165,
      max_hr: 190,
      threshold_pace_s_per_km: 255,
      css_swim_s_per_100m: 95,
    });
  });

  it("sin fila (lectura buena y vacía) sí guarda: eso es un atleta nuevo, no un fallo", async () => {
    usar({ data: null, error: null });

    const res = await applyEstimatedMaxHr(190, 170);

    expect(res.ok).toBe(true);
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});

describe("applyModeledFtp", () => {
  it("EL CASO CLAVE: si la lectura previa falla, no escribe nada", async () => {
    usar({ data: null, error: TIMEOUT });

    const res = await applyModeledFtp(262);

    expect(res.ok).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("con la lectura buena, solo cambia el FTP", async () => {
    usar({ data: FILA, error: null });

    const res = await applyModeledFtp(262.4);

    expect(res.ok).toBe(true);
    expect(upsert.mock.calls[0][0]).toMatchObject({
      ftp_watts: 262,
      threshold_hr: 165,
      max_hr: 188,
      threshold_pace_s_per_km: 255,
      css_swim_s_per_100m: 95,
    });
  });
});

describe("saveAthletePhysiology", () => {
  const CAMPOS = {
    ftp_watts: "260",
    threshold_hr: "166",
    max_hr: "189",
    threshold_pace: "4:10",
    css_swim: "1:33",
  };

  it("si la lectura previa falla, no guarda ni propone nada al entrenador", async () => {
    usar({ data: null, error: TIMEOUT });

    const res = await saveAthletePhysiology(null, form(CAMPOS));

    expect(res.ok).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("con la lectura buena, guarda lo del formulario", async () => {
    usar({ data: FILA, error: null });

    const res = await saveAthletePhysiology(null, form(CAMPOS));

    expect(res).toEqual({ ok: true, tssUpdated: 3, unscored: 0, blocked: 0 });
    expect(upsert.mock.calls[0][0]).toMatchObject({
      ftp_watts: 260,
      threshold_hr: 166,
      max_hr: 189,
    });
  });
});
