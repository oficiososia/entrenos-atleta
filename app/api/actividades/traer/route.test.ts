import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/intervals-icu/traer-al-momento-actions", () => ({ traerMisActividades: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { pedirTraida } from "@/components/hoy/traer-al-abrir";
import { traerMisActividades } from "@/lib/intervals-icu/traer-al-momento-actions";
import type { RespuestaTraer } from "@/lib/intervals-icu/traer-al-momento";

import { maxDuration, POST } from "./route";

const HOST = "nexo.test";

/** La ruta de verdad, llamada como la llama el navegador (que pone el `Origin` él). */
const porLaRuta =
  (origen: string | null = `https://${HOST}`): typeof fetch =>
  async (url, init) => {
    const cabeceras = new Headers(init?.headers);
    cabeceras.set("host", HOST);
    if (origen) cabeceras.set("origin", origen);
    return POST(new Request(new URL(String(url), `https://${HOST}`), { method: init?.method, headers: cabeceras, body: init?.body }));
  };

beforeEach(() => {
  vi.mocked(traerMisActividades).mockReset();
});

describe("POST /api/actividades/traer, desde TraerAlAbrir", () => {
  const respuestas: RespuestaTraer[] = [
    { resultado: "traidas", nuevas: 2 },
    { resultado: "traidas", nuevas: 0 },
    { resultado: "al-dia" },
    { resultado: "sin-emparejar" },
    { resultado: "limitado" },
    { resultado: "error" }, // sin sesión o sin red: lo mismo que contestaba la acción
  ];
  it.each(respuestas)("devuelve tal cual lo que dice la traída: %o", async (r) => {
    vi.mocked(traerMisActividades).mockResolvedValue(r);
    expect(await pedirTraida(porLaRuta())).toEqual(r);
  });

  it("es siempre la traída sola, nunca «a mano» (su límite es el de 15 minutos)", async () => {
    vi.mocked(traerMisActividades).mockResolvedValue({ resultado: "al-dia" });
    await pedirTraida(porLaRuta());
    expect(traerMisActividades).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("desde otra web, o sin origen, no trae nada", async () => {
    for (const origen of ["https://otra.test", null]) {
      const f = porLaRuta(origen);
      expect(await pedirTraida(f)).toEqual({ resultado: "error" });
    }
    expect(traerMisActividades).not.toHaveBeenCalled();
  });

  it("«Hoy» no la pide como server action: en vuelo, dejaría la pantalla sin hidratar", () => {
    const codigo = readFileSync(join(process.cwd(), "components/hoy/traer-al-abrir.tsx"), "utf8");
    expect(codigo).not.toMatch(/from "[^"]*actions"/);
  });

  it("no se guarda en ninguna caché y aguanta los 25 s de la traída", async () => {
    vi.mocked(traerMisActividades).mockResolvedValue({ resultado: "al-dia" });
    const r = await porLaRuta()("/api/actividades/traer", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(maxDuration).toBeGreaterThan(25);
  });

  it("una respuesta que no es JSON (la página de error del servidor) es un error, no un fallo sin atrapar", async () => {
    expect(await pedirTraida(async () => new Response("<html>", { status: 500 }))).toEqual({ resultado: "error" });
  });
});
