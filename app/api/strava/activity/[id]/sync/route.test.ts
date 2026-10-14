import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `POST /api/strava/activity/[id]/sync` trae el detalle de UNA actividad de
 * Strava: su id es numérico. Una sesión de TrainingPeaks (`tp-…`) no tiene
 * detalle que traer, y la de intervals.icu (`i…`) se trae por otro camino: las
 * dos son un 400 explícito, sin tocar a Strava.
 */
const { requireUser, fetchAndStoreActivityDetail } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  fetchAndStoreActivityDetail: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireUser }));
vi.mock("@/lib/strava/detail", () => ({ fetchAndStoreActivityDetail }));

import { POST } from "./route";

const ID_TP = "tp-00000000-0000-0000-0000-000000000001";

const llamar = (id: string) =>
  POST(new NextRequest(`http://localhost/api/strava/activity/${id}/sync`, { method: "POST" }), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/strava/activity/[id]/sync", () => {
  it("un id de TrainingPeaks es un 400 que dice por qué, y no llama a Strava", async () => {
    const r = await llamar(ID_TP);

    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({
      ok: false,
      error: "Una sesión de TrainingPeaks no tiene detalle que sincronizar.",
    });
    expect(fetchAndStoreActivityDetail).not.toHaveBeenCalled();
  });

  it.each(["i12345", "abc", "12abc", "1e3", "0x10", ""])("el id %j no es numérico: 400", async (id) => {
    const r = await llamar(id);

    expect(r.status).toBe(400);
    expect(fetchAndStoreActivityDetail).not.toHaveBeenCalled();
  });

  it("un id de Strava (dígitos) se sincroniza y vuelve a la actividad", async () => {
    fetchAndStoreActivityDetail.mockResolvedValue({ ok: true });

    const r = await llamar("12345");

    expect(fetchAndStoreActivityDetail).toHaveBeenCalledWith(12345);
    expect(r.status).toBeGreaterThanOrEqual(300);
    expect(r.status).toBeLessThan(400);
    expect(r.headers.get("location")).toBe("http://localhost/strava/actividad/12345");
  });
});
