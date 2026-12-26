// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EntradaDeGrafica, observarEntrada } from "@/components/ui/entra-en-pantalla";
import { VIGIA_MS } from "@/components/forma/entrada";

/**
 * LA REGLA: la gráfica está dibujada por defecto. Solo se esconde a la espera
 * de entrar si el navegador está pintando, y si deja de pintar se enseña.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Aviso = (entradas: Array<{ isIntersecting: boolean; intersectionRatio: number; intersectionRect: { height: number }; rootBounds: null; target: Element }>) => void;
let vigilados: Element[] = [];
let avisar: Aviso = () => {};
const asoma = (target: Element, intersectionRatio: number) =>
  avisar([{ isIntersecting: true, intersectionRatio, intersectionRect: { height: 10 }, rootBounds: null, target }]);

/** El reloj de las animaciones: al día (el navegador pinta) o parado. */
function reloj(estado: "al dia" | "parado") {
  Object.defineProperty(document, "timeline", {
    configurable: true,
    value: {
      get currentTime() {
        return performance.now() - (estado === "al dia" ? 0 : 7000);
      },
    },
  });
}

// El observador es uno para toda la app: se crea una vez y se queda.
vi.stubGlobal(
  "IntersectionObserver",
  class {
    constructor(cb: Aviso) {
      avisar = cb;
    }
    observe(el: Element) {
      vigilados.push(el);
    }
    unobserve(el: Element) {
      vigilados = vigilados.filter((x) => x !== el);
    }
    disconnect() {}
  },
);

beforeEach(() => {
  vigilados = [];
  vi.useFakeTimers();
  window.matchMedia = ((q: string) => ({ matches: false, media: q })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("observarEntrada", () => {
  const caja = () => document.body.appendChild(document.createElement("div"));
  const avisos = () => ({ alEsperar: vi.fn(), alEntrar: vi.fn(), alRendirse: vi.fn() });

  it("espera, y entra al verse el 30 %", () => {
    reloj("al dia");
    const a = avisos();
    const el = caja();
    observarEntrada(el, { nacioHidratando: false, ...a });
    expect(a.alEsperar).toHaveBeenCalledTimes(1);
    asoma(el, 0.1);
    expect(a.alEntrar).not.toHaveBeenCalled();
    asoma(el, 0.3);
    expect(a.alEntrar).toHaveBeenCalledTimes(1);
    expect(vigilados).toHaveLength(0);
  });

  it("con el reloj parado o con movimiento reducido no se toca nada", () => {
    const a = avisos();
    reloj("parado");
    observarEntrada(caja(), { nacioHidratando: false, ...a });
    reloj("al dia");
    window.matchMedia = ((q: string) => ({ matches: q.includes("reduce"), media: q })) as unknown as typeof window.matchMedia;
    observarEntrada(caja(), { nacioHidratando: false, ...a });
    expect(a.alEsperar).not.toHaveBeenCalled();
    expect(vigilados).toHaveLength(0);
  });
});

describe("EntradaDeGrafica", () => {
  let raiz: Root;

  function montar() {
    const sitio = document.body.appendChild(document.createElement("div"));
    raiz = createRoot(sitio);
    act(() => raiz.render(createElement(EntradaDeGrafica, null, createElement("i", { "data-entra": "barra" }))));
    return sitio.firstElementChild as HTMLElement;
  }

  afterEach(() => act(() => raiz.unmount()));

  it("con el reloj parado se queda dibujada, sin atributo", () => {
    reloj("parado");
    expect(montar().hasAttribute("data-entrada")).toBe(false);
  });

  it("si el navegador deja de pintar mientras espera, se enseña sin entrada", () => {
    reloj("al dia");
    const grafica = montar();
    expect(grafica.getAttribute("data-entrada")).toBe("espera");
    reloj("parado");
    act(() => {
      vi.advanceTimersByTime(VIGIA_MS);
    });
    expect(grafica.hasAttribute("data-entrada")).toBe(false);
    expect(vigilados).toHaveLength(0);
  });

  it("al entrar sin nada que vaya a correr, queda dibujada", () => {
    reloj("al dia");
    const grafica = montar();
    act(() => asoma(grafica, 1));
    expect(grafica.hasAttribute("data-entrada")).toBe(false);
  });
});
