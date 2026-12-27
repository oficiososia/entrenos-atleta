import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * La puerta de la subida: quién puede entrar, qué se rechaza y qué se contesta.
 * El lector y el guardado son los de verdad, sobre una base en memoria.
 */
const m = vi.hoisted(() => ({ requireAthlete: vi.fn(), cliente: null as unknown, revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("@/lib/auth", () => ({ requireAthlete: m.requireAthlete }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => m.cliente }));
vi.mock("@/lib/actividades/metrics-sql", () => ({ getUmbralesPorFecha: async () => null }));
vi.mock("@/lib/segmentos/al-llegar", () => ({ detectarAlLlegar: async () => 0 }));

import { baseDeMentira, type BaseDeMentira } from "@/lib/actividades/fit/__fixtures__/base-de-mentira";
import { TAMANO_MAXIMO_SUBIDA } from "@/lib/actividades/fit/leer-fit";

import { POST } from "./route";

const ATLETA = "00000000-0000-4000-8000-000000000001";
const fixture = (n: string) => new Uint8Array(readFileSync(path.join(process.cwd(), "lib/actividades/fit/__fixtures__", n)));

let bd: BaseDeMentira;
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  bd = baseDeMentira({});
  m.cliente = bd.cliente;
  m.requireAthlete.mockResolvedValue({ id: ATLETA });
});

async function subir(bytes: Uint8Array | null, nombre = "a.fit", { paso = "guardar", origen = "https://nexo.test", extra = {} as Record<string, string> } = {}) {
  const body = new FormData();
  if (bytes) body.set("fichero", new File([bytes as Uint8Array<ArrayBuffer>], nombre));
  body.set("paso", paso);
  for (const [k, v] of Object.entries(extra)) body.set(k, v);
  const r = await POST(new Request("https://nexo.test/api/actividades/subir", { method: "POST", body, headers: origen ? { origin: origen } : {} }) as never);
  return { status: r.status, json: await r.json() };
}

describe("POST /api/actividades/subir", () => {
  it("leer no escribe; guardar, sí, y repinta las pantallas", async () => {
    const leida = await subir(fixture("bici-potencia.fit"), "a.fit", { paso: "leer" });
    expect(leida).toMatchObject({ status: 200, json: { ok: true, vista: { tramos: [{ actividad: { sportType: "Ride" } }] } } });
    expect(bd.escrituras()).toEqual([]);
    const guardada = await subir(fixture("bici-potencia.fit"));
    expect(guardada).toMatchObject({ status: 200, json: { ok: true, tramos: [{ estado: "guardada" }] } });
    expect(m.revalidatePath).toHaveBeenCalledWith("/actividades");
  });

  it("siempre para quien tiene la sesión: lo que diga el formulario no cuenta", async () => {
    await subir(fixture("bici-potencia.fit"), "a.fit", { extra: { athlete_id: "otro", id: "i1" } });
    expect(bd.t.intervals_activities[0].athlete_id).toBe(ATLETA);
  });

  it("sin sesión no se lee el archivo", async () => {
    m.requireAthlete.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(subir(fixture("bici-potencia.fit"))).rejects.toThrow("NEXT_REDIRECT");
    expect(bd.escrituras()).toEqual([]);
  });

  it("desde otra web, o sin origen, no", async () => {
    expect((await subir(fixture("bici-potencia.fit"), "a.fit", { origen: "https://otra.test" })).status).toBe(403);
    expect((await subir(fixture("bici-potencia.fit"), "a.fit", { origen: "" })).status).toBe(403);
    expect(m.requireAthlete).not.toHaveBeenCalled();
  });

  it("uno que pesa de más, uno dañado, uno que no es y ninguno: dicen qué hacer y no escriben", async () => {
    expect(await subir(new Uint8Array(TAMANO_MAXIMO_SUBIDA + 1))).toMatchObject({ status: 413, json: { ok: false, error: expect.stringContaining("4 MB") } });
    expect(await subir(fixture("bici-potencia.fit").slice(0, 5000))).toMatchObject({ status: 422, json: { error: expect.stringContaining("dañado") } });
    expect((await subir(new Uint8Array(100), "foto.jpg")).status).toBe(415);
    expect((await subir(null)).status).toBe(400);
    expect(bd.escrituras()).toEqual([]);
  });

  it("si la base falla, 500 (se puede repetir) y sin contar por qué", async () => {
    bd.fallar("intervals_activities", "insert");
    const r = await subir(fixture("bici-potencia.fit"));
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.json)).not.toContain("fallo de prueba");
  });
});
