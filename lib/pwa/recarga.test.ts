import { runInNewContext } from "node:vm";

import { describe, expect, it } from "vitest";

import { decidirRecarga, preguntarVersion } from "./recarga";
import { fuenteDelServiceWorker } from "./service-worker";

const base = { habiaControlador: true, formularioAMedias: false, versionDeLaPagina: "aaa1111", versionNueva: "bbb2222" };

describe("decidirRecarga", () => {
  it("primera instalación del service worker: no recarga, sea cual sea la versión", () => {
    for (const formularioAMedias of [false, true]) {
      for (const versionNueva of ["aaa1111", "bbb2222", null]) {
        expect(decidirRecarga({ ...base, habiaControlador: false, formularioAMedias, versionNueva })).toBe("nada");
      }
    }
  });
  it("la página es de una versión vieja y nada a medias: recarga", () => {
    expect(decidirRecarga(base)).toBe("recargar");
  });
  it("la página es de una versión vieja con un formulario a medias: espera a la siguiente navegación", () => {
    expect(decidirRecarga({ ...base, formularioAMedias: true })).toBe("esperar");
  });
  it("la página ya es la de la versión nueva (la primera apertura tras un despliegue): ni recarga ni espera", () => {
    expect(decidirRecarga({ ...base, versionNueva: "aaa1111" })).toBe("nada");
    expect(decidirRecarga({ ...base, versionNueva: "aaa1111", formularioAMedias: true })).toBe("nada");
  });
  it("sin saber alguna de las dos versiones, como siempre: recarga, o espera al formulario", () => {
    const dudas: { versionDeLaPagina: string | null; versionNueva: string | null }[] = [
      { versionDeLaPagina: "aaa1111", versionNueva: null },
      { versionDeLaPagina: null, versionNueva: "aaa1111" },
      { versionDeLaPagina: null, versionNueva: null },
      { versionDeLaPagina: "", versionNueva: "" },
      { versionDeLaPagina: "dev", versionNueva: "dev" }, // sin versión de verdad: iguales no dice nada
    ];
    for (const d of dudas) {
      expect(decidirRecarga({ ...base, ...d })).toBe("recargar");
      expect(decidirRecarga({ ...base, ...d, formularioAMedias: true })).toBe("esperar");
    }
  });
});

describe("preguntarVersion", () => {
  /** El service worker de verdad (`fuenteDelServiceWorker`), con su oyente de `message`. */
  function swDeVerdad(version: string): Pick<ServiceWorker, "postMessage"> {
    const oyentes: Record<string, (e: unknown) => void> = {};
    runInNewContext(fuenteDelServiceWorker(version), {
      self: { addEventListener: (tipo: string, f: (e: unknown) => void) => void (oyentes[tipo] = f), location: { origin: "https://x" } },
      URL,
    });
    return {
      postMessage: (data: unknown, puertos?: unknown) => oyentes.message({ data, ports: puertos }),
    } as Pick<ServiceWorker, "postMessage">;
  }

  it("el service worker de la app contesta su versión", async () => {
    expect(await preguntarVersion(swDeVerdad("bbb2222"))).toBe("bbb2222");
  });
  it("sin service worker, mudo, que lanza o que contesta otra cosa: null", async () => {
    expect(await preguntarVersion(null)).toBeNull();
    expect(await preguntarVersion({ postMessage: () => {} } as never, 20)).toBeNull();
    const lanza = {
      postMessage: () => {
        throw new Error("InvalidStateError");
      },
    };
    expect(await preguntarVersion(lanza as never)).toBeNull();
    const raro = { postMessage: (_: unknown, [p]: [MessagePort]) => p.postMessage({ version: 1 }) };
    expect(await preguntarVersion(raro as never)).toBeNull();
  });
});
