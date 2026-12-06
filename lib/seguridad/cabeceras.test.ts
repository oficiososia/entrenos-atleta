import { describe, expect, it } from "vitest";

import nextConfig from "@/next.config";

import { CABECERAS_DE_LA_PAGINA_PUBLICA, CABECERAS_DE_SEGURIDAD } from "./cabeceras";

/** Las cabeceras que `next.config.ts` pone en una ruta, por su `source`. */
async function deLaRuta(source: string): Promise<Record<string, string>> {
  const reglas = (await nextConfig.headers?.()) ?? [];
  const regla = reglas.find((r) => r.source === source);
  return Object.fromEntries((regla?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]));
}

describe("las cabeceras de seguridad de Nexo (SEGURIDAD-FORMULARIO.md S-10)", () => {
  it("todas las rutas: nadie mete Nexo en un iframe (clickjacking de la casilla comercial)", async () => {
    const h = await deLaRuta("/:path*");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
  });

  it("todas las rutas: sin adivinar tipos, referer corto, HTTPS y solo los permisos que usa (micrófono del dictado y GPS)", async () => {
    const h = await deLaRuta("/:path*");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["strict-transport-security"]).toMatch(/^max-age=\d{8,}; includeSubDomains$/);
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["permissions-policy"]).toContain("microphone=(self)");
    expect(h["permissions-policy"]).toContain("geolocation=(self)");
    for (const d of ["base-uri 'self'", "object-src 'none'", "form-action 'self'"]) expect(h["content-security-policy"]).toContain(d);
  });

  it("la página pública y su API: la ficha de la URL no sale en ningún Referer", async () => {
    expect((await deLaRuta("/preparar/:path*"))["referrer-policy"]).toBe("no-referrer");
    expect((await deLaRuta("/api/preparar/:path*"))["referrer-policy"]).toBe("no-referrer");
  });

  it("la página pública, su API y la de quien anima: fuera de buscadores y de su caché (también las imágenes)", async () => {
    for (const ruta of ["/preparar/:path*", "/api/preparar/:path*", "/animar/:path*"]) {
      expect((await deLaRuta(ruta))["x-robots-tag"], ruta).toBe("noindex, nofollow, noarchive");
    }
  });

  it("las listas de lib/seguridad/cabeceras.ts son las que se sirven", async () => {
    expect(Object.keys(await deLaRuta("/:path*"))).toEqual(CABECERAS_DE_SEGURIDAD.map((c) => c.key.toLowerCase()));
    expect(CABECERAS_DE_LA_PAGINA_PUBLICA.map((c) => c.key)).toEqual(["Referrer-Policy", "X-Robots-Tag"]);
  });
});
