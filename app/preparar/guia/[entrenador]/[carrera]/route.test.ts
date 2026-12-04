import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => undefined }));

import { GET } from "./route";

/*
 * La ruta de la guía pública, de punta a punta con Storage simulado: los dos
 * tramos de la URL llegan a `respuestaDeLaGuia` y su 200 o su 404 salen tal cual.
 */

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const pedirLaGuia = (entrenador: string, carrera: string) => GET(new Request(`https://nexo.test/preparar/guia/${entrenador}/${carrera}`), { params: Promise.resolve({ entrenador, carrera }) });

describe("GET /preparar/guia/[entrenador]/[carrera]", () => {
  it("sirve el HTML publicado de esa dirección y esa carrera", async () => {
    vi.stubEnv("PREPARAR_CARRERA_DB_SECRET", "un-secreto-de-mas-de-24-caracteres");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    const pedir = vi.fn(async (url: string) => (url.endsWith("/guias/borja/media-sevilla/guia.html") ? new Response("<!doctype html><title>Guía</title>") : new Response("", { status: 400 })));
    vi.stubGlobal("fetch", pedir);
    const r = await pedirLaGuia("borja", "media-sevilla");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(r.headers.get("content-security-policy")).toContain("script-src 'none'");
    expect(await r.text()).toBe("<!doctype html><title>Guía</title>");
    expect((await pedirLaGuia("borja", "maraton-valencia")).status).toBe(404);
  });

  it("sin el secreto de la página pública, 404 (todo /preparar cae cerrado)", async () => {
    vi.stubEnv("PREPARAR_CARRERA_DB_SECRET", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    const pedir = vi.fn();
    vi.stubGlobal("fetch", pedir);
    expect((await pedirLaGuia("borja", "media-sevilla")).status).toBe(404);
    expect(pedir).not.toHaveBeenCalled();
  });
});
