import { describe, expect, it, vi } from "vitest";

import { CSP_DE_LA_GUIA, objetoDeLaGuia, respuestaDeLaGuia } from "./guia-publica";

/*
 * LA GUÍA PÚBLICA (la 56): el HTML del bucket, servido con su tipo y su CSP;
 * un 404 de verdad si no está o no tiene forma; Storage simulado (sin red).
 */

const SECRETO = "un-secreto-de-mas-de-24-caracteres";
const ENV = { PREPARAR_CARRERA_DB_SECRET: SECRETO, NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co/" };
const HTML = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Guía</title></head><body><nav class="descargas"></nav><main class="guia movil"></main></body></html>';

function storage(r: () => Response | Promise<Response>) {
  return vi.fn(async (_url: string, _init?: RequestInit) => r());
}

describe("objetoDeLaGuia: solo direcciones y claves con forma", () => {
  it("la ruta en el bucket, estable y sin versión", () => {
    expect(objetoDeLaGuia("borja", "media-sevilla")).toBe("borja/media-sevilla/guia.html");
  });
  it("nada que no tenga forma (ni barras, ni puntos, ni mayúsculas, ni vacío)", () => {
    for (const [e, c] of [["Borja", "media-sevilla"], ["borja", "media.sevilla"], ["borja", ".."], ["bo", "media-sevilla"], ["borja", "x"], ["", ""], ["borja%2F..", "a4"]]) {
      expect(objetoDeLaGuia(e!, c!), `${e}/${c}`).toBeNull();
    }
  });
});

describe("respuestaDeLaGuia", () => {
  it("lee `guia.html` del bucket público y lo sirve como HTML con su CSP, nosniff, noindex y caché corta", async () => {
    const pedir = storage(() => new Response(HTML, { status: 200, headers: { "Content-Type": "text/plain" } }));
    const r = await respuestaDeLaGuia("borja", "media-sevilla", ENV, pedir as unknown as typeof fetch);
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(pedir.mock.calls[0]![0]).toBe("https://x.supabase.co/storage/v1/object/public/guias/borja/media-sevilla/guia.html");
    expect(pedir.mock.calls[0]![1]).toEqual({ cache: "no-store" });
    expect(r.status).toBe(200);
    expect(await r.text()).toBe(HTML);
    expect(r.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(r.headers.get("content-security-policy")).toBe(CSP_DE_LA_GUIA);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("x-robots-tag")).toBe("noindex");
    expect(r.headers.get("cache-control")).toBe("public, max-age=60, s-maxage=60");
  });

  it("la CSP: ningún script; estilos e imágenes en línea, data: y https; letra data:; ni formularios ni marcos", () => {
    const d = Object.fromEntries(CSP_DE_LA_GUIA.split("; ").map((x) => [x.split(" ")[0], x.split(" ").slice(1).join(" ")]));
    expect(d).toEqual({
      "default-src": "'none'",
      "script-src": "'none'",
      "style-src": "'unsafe-inline' data: https:",
      "img-src": "data: https:",
      "font-src": "data:",
      "connect-src": "'none'",
      "base-uri": "'none'",
      "form-action": "'none'",
      "frame-ancestors": "'none'",
    });
    expect(CSP_DE_LA_GUIA).not.toMatch(/unsafe-eval|'self'|\*/);
  });

  it("404 DE VERDAD si el objeto no está (Storage contesta 400 o 404), sin caché ni índice", async () => {
    for (const status of [400, 404]) {
      const r = await respuestaDeLaGuia("borja", "no-publicada", ENV, storage(() => new Response('{"error":"not_found"}', { status })) as unknown as typeof fetch);
      expect(r.status, String(status)).toBe(404);
      expect(r.headers.get("content-type")).toBe("text/plain; charset=utf-8");
      expect(r.headers.get("cache-control")).toBe("no-store");
      expect(r.headers.get("x-robots-tag")).toBe("noindex");
      expect(await r.text()).toBe("Not Found");
    }
  });

  it("404 sin preguntar a Storage: sin forma, sin el secreto de la página pública o sin la URL de Supabase", async () => {
    const pedir = storage(() => new Response(HTML));
    for (const [e, c, env] of [
      ["Borja", "media-sevilla", ENV],
      ["borja", "../../otro-bucket/x", ENV],
      ["borja", "media-sevilla", { NEXT_PUBLIC_SUPABASE_URL: ENV.NEXT_PUBLIC_SUPABASE_URL }],
      ["borja", "media-sevilla", { PREPARAR_CARRERA_DB_SECRET: "corto" , NEXT_PUBLIC_SUPABASE_URL: ENV.NEXT_PUBLIC_SUPABASE_URL }],
      ["borja", "media-sevilla", { PREPARAR_CARRERA_DB_SECRET: SECRETO }],
    ] as const) {
      const r = await respuestaDeLaGuia(e, c, env, pedir as unknown as typeof fetch);
      expect(r.status, `${e}/${c} ${JSON.stringify(env)}`).toBe(404);
    }
    expect(pedir).not.toHaveBeenCalled();
  });

  it("si Storage falla (5xx o red), 503 sin caché: no es que no exista", async () => {
    const caido = await respuestaDeLaGuia("borja", "media-sevilla", ENV, storage(() => new Response("boom", { status: 502 })) as unknown as typeof fetch);
    expect(caido.status).toBe(503);
    expect(caido.headers.get("cache-control")).toBe("no-store");
    const sinRed = await respuestaDeLaGuia("borja", "media-sevilla", ENV, (async () => { throw new Error("red"); }) as unknown as typeof fetch);
    expect(sinRed.status).toBe(503);
  });
});
