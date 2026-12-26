// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EntradaDeGrafica, observarEntrada } from "@/components/ui/entra-en-pantalla";
import { DURACION_DE_ENTRADA_MS } from "@/lib/ui/entrada-en-pantalla";

/**
 * LA REGLA: el dato se dibuja por defecto. La entrada de una gráfica no la
 * esconde nunca a la espera de nada (ni de un `IntersectionObserver`, ni de
 * una animación): o arranca porque va a correr, o la gráfica se queda como
 * está, entera.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Aviso = (entradas: Array<{ isIntersecting: boolean; target: Element }>) => void;
let vigilados: Element[] = [];
let avisar: Aviso = () => {};

/** Dónde cae la caja de todo elemento: a la vista o por debajo de la ventana. */
function colocar(donde: "a la vista" | "fuera") {
  const top = donde === "a la vista" ? 100 : 5000;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top, bottom: top + 200, left: 0, right: 300, width: 300, height: 200, x: 0, y: top, toJSON: () => ({}) });
}

/** El reloj de las animaciones: al día (el navegador pinta) o parado (no pinta). */
function reloj(estado: "al dia" | "parado") {
  Object.defineProperty(document, "timeline", { configurable: true, value: { currentTime: estado === "al dia" ? performance.now() : performance.now() - 7000 } });
}

beforeEach(() => {
  vigilados = [];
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
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("observarEntrada", () => {
  const caja = () => document.body.appendChild(document.createElement("div"));

  it("montada por el cliente y a la vista: entra ya, sin esperar a ningún observador", () => {
    colocar("a la vista");
    reloj("al dia");
    const alEsperar = vi.fn();
    const alEntrar = vi.fn();
    observarEntrada(caja(), { nacioHidratando: false, alEsperar, alEntrar });
    expect(alEntrar).toHaveBeenCalledTimes(1);
    expect(alEsperar).not.toHaveBeenCalled();
    expect(vigilados).toHaveLength(0);
  });

  it("si el navegador no pinta (reloj parado), no hay entrada y nadie toca nada", () => {
    colocar("a la vista");
    reloj("parado");
    const alEsperar = vi.fn();
    const alEntrar = vi.fn();
    observarEntrada(caja(), { nacioHidratando: false, alEsperar, alEntrar });
    expect(alEntrar).not.toHaveBeenCalled();
    expect(alEsperar).not.toHaveBeenCalled();
  });

  it("fuera de la pantalla: se vigila y entra al asomar", () => {
    colocar("fuera");
    reloj("al dia");
    const alEsperar = vi.fn();
    const alEntrar = vi.fn();
    const el = caja();
    observarEntrada(el, { nacioHidratando: true, alEsperar, alEntrar });
    expect(alEsperar).toHaveBeenCalledTimes(1);
    expect(alEntrar).not.toHaveBeenCalled();
    expect(vigilados).toEqual([el]);
    avisar([{ isIntersecting: false, target: el }]);
    expect(alEntrar).not.toHaveBeenCalled();
    avisar([{ isIntersecting: true, target: el }]);
    expect(alEntrar).toHaveBeenCalledTimes(1);
    expect(vigilados).toHaveLength(0);
  });

  it("lo que el servidor ya pintó a la vista, o con movimiento reducido: sin entrada", () => {
    colocar("a la vista");
    reloj("al dia");
    const alEntrar = vi.fn();
    observarEntrada(caja(), { nacioHidratando: true, alEntrar });
    window.matchMedia = ((q: string) => ({ matches: q.includes("reduce"), media: q })) as unknown as typeof window.matchMedia;
    observarEntrada(caja(), { nacioHidratando: false, alEntrar });
    expect(alEntrar).not.toHaveBeenCalled();
  });
});

describe("EntradaDeGrafica", () => {
  let raiz: Root;
  let sitio: HTMLDivElement;

  function montar() {
    sitio = document.body.appendChild(document.createElement("div"));
    raiz = createRoot(sitio);
    act(() => raiz.render(createElement(EntradaDeGrafica, null, createElement("i", { "data-entra": "barra" }))));
    return sitio.firstElementChild as HTMLElement;
  }

  afterEach(() => act(() => raiz.unmount()));

  it("fuera de la pantalla NO se esconde mientras espera: sigue dibujada", () => {
    colocar("fuera");
    reloj("al dia");
    const grafica = montar();
    expect(grafica.hasAttribute("data-entrada")).toBe(false);
    expect(vigilados).toEqual([grafica]);
  });

  it("con el reloj parado se queda dibujada, sin atributo de entrada", () => {
    colocar("a la vista");
    reloj("parado");
    expect(montar().hasAttribute("data-entrada")).toBe(false);
  });

  it("a la vista y con el navegador pintando: entra, y un temporizador la suelta", () => {
    vi.useFakeTimers();
    colocar("a la vista");
    reloj("al dia");
    const grafica = montar();
    expect(grafica.getAttribute("data-entrada")).toBe("entra");
    act(() => {
      vi.advanceTimersByTime(DURACION_DE_ENTRADA_MS);
    });
    expect(grafica.hasAttribute("data-entrada")).toBe(false);
  });

  it("una animación que nace en pausa no va a correr: la gráfica se queda dibujada", () => {
    colocar("a la vista");
    reloj("al dia");
    const pieza = document.createElement("i");
    pieza.setAttribute("data-entra", "barra");
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [{ playState: "paused", currentTime: 0, effect: { target: pieza } }],
    });
    try {
      expect(montar().hasAttribute("data-entrada")).toBe(false);
    } finally {
      delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
    }
  });
});
