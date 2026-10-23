import { describe, expect, it } from "vitest";

import { fuenteDelServiceWorker } from "./service-worker";

describe("fuenteDelServiceWorker", () => {
  it("dos versiones dan bytes distintos (es lo que dispara la actualización)", () => {
    expect(fuenteDelServiceWorker("abc1234")).not.toBe(fuenteDelServiceWorker("def5678"));
  });

  it("la caché va por versión y se entra sin esperar", () => {
    const sw = fuenteDelServiceWorker("abc1234");
    expect(sw).toContain('const VERSION = "abc1234"');
    expect(sw).toContain('"entrenos-atleta-" + VERSION');
    expect(sw).toContain("self.skipWaiting()");
    expect(sw).toContain("self.clients.claim()");
  });

  it("es JavaScript válido aunque la versión traiga comillas", () => {
    // `new Function` solo compila; no ejecuta nada del SW.
    expect(() => new Function(fuenteDelServiceWorker('x"y\n'))).not.toThrow();
    expect(() => new Function(fuenteDelServiceWorker("abc1234"))).not.toThrow();
  });

  it("las navegaciones no se guardan en caché", () => {
    const sw = fuenteDelServiceWorker("v");
    const nav = sw.slice(sw.indexOf('req.mode === "navigate"'), sw.indexOf("isCacheableAsset(url)) {"));
    expect(nav).not.toContain("cache.put");
  });
});
