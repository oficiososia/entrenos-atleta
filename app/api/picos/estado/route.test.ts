import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentAthlete, estadoDePicos } = vi.hoisted(() => ({ getCurrentAthlete: vi.fn(), estadoDePicos: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentAthlete }));
vi.mock("@/lib/actividades/cached-queries", () => ({ estadoDePicos }));

import { GET } from "./route";

beforeEach(() => {
  getCurrentAthlete.mockReset();
  estadoDePicos.mockReset();
});

describe("GET /api/picos/estado", () => {
  it("sin sesión, 401 y no se pregunta nada", async () => {
    getCurrentAthlete.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(estadoDePicos).not.toHaveBeenCalled();
  });

  it("el estado de los picos del atleta de la sesión, sin caché", async () => {
    getCurrentAthlete.mockResolvedValue({ id: "a1" });
    estadoDePicos.mockResolvedValue("calculando");
    const r = await GET();
    expect(estadoDePicos).toHaveBeenCalledWith("a1");
    expect(await r.json()).toEqual({ estado: "calculando" });
    expect(r.headers.get("Cache-Control")).toBe("no-store");
  });
});
