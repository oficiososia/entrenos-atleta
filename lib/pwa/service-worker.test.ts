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

  describe("avisos push", () => {
    it("renotify solo cuando hay tag (sin tag lanzaría TypeError)", () => {
      const sw = fuenteDelServiceWorker("v");
      expect(sw).toContain("renotify: Boolean(payload.tag)");
      expect(sw).not.toContain("renotify: true");
    });

    it("pulsar el aviso enfoca una ventana abierta o abre la url del payload", () => {
      const sw = fuenteDelServiceWorker("v");
      const click = sw.slice(sw.indexOf('"notificationclick"'));
      expect(click).toContain("client.focus()");
      expect(click).toContain("self.clients.openWindow(targetUrl)");
      expect(sw).toContain('data: { url: payload.url || "/" }');
    });

    /**
     * Ejecuta el handler `push` real del SW con el payload del chat y comprueba
     * lo que le pide a `showNotification`.
     */
    it("el payload del chat se pinta con título, texto, tag y renotify", () => {
      const sw = fuenteDelServiceWorker("v");
      const handlers: Record<string, (e: unknown) => void> = {};
      const mostradas: Array<{ title: string; options: Record<string, unknown> }> = [];
      const self_ = {
        location: { origin: "https://nexo.test" },
        addEventListener: (tipo: string, f: (e: unknown) => void) => {
          handlers[tipo] = f;
        },
        registration: {
          showNotification: (title: string, options: Record<string, unknown>) => {
            mostradas.push({ title, options });
            return Promise.resolve();
          },
        },
      };
      new Function("self", "caches", sw)(self_, {});
      const payload = { title: "Tu entrenador", body: "Mañana series", url: "/coach", tag: "chat" };
      handlers.push({ data: { json: () => payload }, waitUntil: () => {} });
      expect(mostradas).toHaveLength(1);
      expect(mostradas[0].title).toBe("Tu entrenador");
      expect(mostradas[0].options).toMatchObject({
        body: "Mañana series",
        tag: "chat",
        renotify: true,
        data: { url: "/coach" },
      });
      // Sin tag: renotify en false (true lanzaría TypeError en el navegador).
      handlers.push({ data: { json: () => ({ title: "x", body: "y" }) }, waitUntil: () => {} });
      expect(mostradas[1].options.renotify).toBe(false);
    });
  });
});
