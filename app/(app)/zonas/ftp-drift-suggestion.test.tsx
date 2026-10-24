import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * La sugerencia de FTP de /zonas ante una curva que no se pudo leer. Antes, un
 * fallo de lectura llegaba como curva a ceros, sin modelo, y la tarjeta callaba:
 * lo mismo que cuando tu FTP está al día. Ahora lo dice y no sugiere nada.
 *
 * El modelo y el banner se sustituyen: aquí se comprueba QUÉ decide la tarjeta.
 */
const { getMmpForAthlete, getUmbralesVigentes, fitPowerDurationModel } = vi.hoisted(() => ({
  getMmpForAthlete: vi.fn(),
  getUmbralesVigentes: vi.fn(),
  fitPowerDurationModel: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "a1", body_weight_kg: 70 })) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/actividades/cached-queries", () => ({ getMmpForAthlete }));
vi.mock("@/lib/athlete/zones-queries", () => ({ getUmbralesVigentes }));
vi.mock("@/lib/actividades/power-duration", () => ({ fitPowerDurationModel }));
vi.mock("./ftp-drift-banner", () => ({
  FtpDriftBanner: ({ modeledFtp, currentFtp, driftPct }: { modeledFtp: number; currentFtp: number; driftPct: number }) =>
    createElement("div", { "data-banner": `${modeledFtp}/${currentFtp}/${driftPct}` }),
}));

import type { CurvaDePotencia } from "@/lib/actividades/curva-de-potencia";

import { FtpDriftSuggestion } from "./ftp-drift-suggestion";

const PUNTOS = [{ duration_s: 1200, max_watts: 280, achieved_in_activity_id: "r1", achieved_at: null, degraded: false }];
const actual = (extra: Partial<CurvaDePotencia> = {}): CurvaDePotencia => ({
  puntos: PUNTOS,
  salidas: 3,
  conPotencia: 3,
  primera: "2026-08-01",
  ...extra,
});

async function pintar(): Promise<string> {
  const el = (await FtpDriftSuggestion()) as ReactElement | null;
  return el ? renderToStaticMarkup(el) : "";
}

beforeEach(() => {
  getMmpForAthlete.mockReset();
  getUmbralesVigentes.mockReset().mockResolvedValue({ ftpWatts: 250 });
  fitPowerDurationModel.mockReset();
});

describe("FtpDriftSuggestion", () => {
  it("error de lectura: lo dice y no sugiere nada (no es «sin deriva»)", async () => {
    getMmpForAthlete.mockResolvedValue({ ok: false, error: "statement timeout" });
    const html = await pintar();
    expect(html).toContain('role="alert"');
    expect(html).toContain("No se pudo comprobar tu FTP con tus salidas.");
    expect(html).not.toContain("data-banner");
    expect(fitPowerDurationModel).not.toHaveBeenCalled();
  });

  it("sin salidas con potencia: sin modelo, calla", async () => {
    getMmpForAthlete.mockResolvedValue({ ok: true, actual: actual({ conPotencia: 0 }), anterior: null });
    fitPowerDurationModel.mockReturnValue(null);
    expect(await pintar()).toBe("");
  });

  it("con datos y deriva > 3 %: el banner con el FTP modelado, desde la curva actual", async () => {
    getMmpForAthlete.mockResolvedValue({ ok: true, actual: actual(), anterior: null });
    fitPowerDurationModel.mockReturnValue({ mFtp: 270 });
    expect(await pintar()).toContain('data-banner="270/250/8"');
    expect(fitPowerDurationModel).toHaveBeenCalledWith(PUNTOS);
  });

  it("con datos y deriva ≤ 3 %: calla", async () => {
    getMmpForAthlete.mockResolvedValue({ ok: true, actual: actual(), anterior: null });
    fitPowerDurationModel.mockReturnValue({ mFtp: 255 });
    expect(await pintar()).toBe("");
  });
});
