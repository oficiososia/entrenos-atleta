// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useBarrasConLupa, useLupa, type OpcionesDeLupa } from "./usar-lupa";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let caja: HTMLElement;
let reducido = false;

function Prueba(o: OpcionesDeLupa) {
  return <div id="g" ref={useLupa(o)} />;
}
function Barras() {
  return (
    <div id="g" ref={useBarrasConLupa()}>
      <i data-barra="" />
      <i data-barra="" />
      <i data-barra="" />
    </div>
  );
}

const montar = (n: React.ReactNode) => {
  act(() => raiz.render(n));
  return document.getElementById("g")!;
};
const dedo = (tipo: string, x: number, y = 100, en: EventTarget = window, extra: PointerEventInit = {}) => {
  const e = new MouseEvent(tipo, { clientX: x, clientY: y, bubbles: true }) as MouseEvent & Record<string, unknown>;
  for (const [k, v] of Object.entries({ pointerId: 1, isPrimary: true, pointerType: "touch", ...extra })) Object.defineProperty(e, k, { value: v });
  en.dispatchEvent(e);
};
const fuera = (el: HTMLElement) => el.hasAttribute("data-lupa");

beforeEach(() => {
  vi.useFakeTimers();
  reducido = false;
  window.innerWidth = 390;
  window.matchMedia = ((q: string) => ({ matches: q.includes("reduce") && reducido })) as typeof window.matchMedia;
  caja = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caja);
});
afterEach(() => {
  act(() => raiz.unmount());
  caja.remove();
  vi.useRealTimers();
});

describe("useLupa: cuándo sale", () => {
  it("al deslizar de lado, y se va al soltar", () => {
    const alMover = vi.fn();
    const alSoltar = vi.fn();
    const el = montar(<Prueba alMover={alMover} alSoltar={alSoltar} />);
    dedo("pointerdown", 200, 100, el);
    dedo("pointermove", 203);
    expect(fuera(el)).toBe(false);
    dedo("pointermove", 212);
    expect(fuera(el)).toBe(true);
    expect(alMover).toHaveBeenLastCalledWith(212, 100, el);
    dedo("pointerup", 230);
    expect(fuera(el)).toBe(false);
    expect(alSoltar).toHaveBeenCalledWith(230, 100, false, el);
  });

  it("al mantener el dedo quieto; con `espera: null`, no", () => {
    const el = montar(<Prueba />);
    dedo("pointerdown", 200, 100, el);
    vi.advanceTimersByTime(160);
    expect(fuera(el)).toBe(false);
    vi.advanceTimersByTime(20);
    expect(fuera(el)).toBe(true);
    dedo("pointerup", 200);

    montar(<Prueba espera={null} />);
    dedo("pointerdown", 200, 100, el);
    vi.advanceTimersByTime(2000);
    expect(fuera(el)).toBe(false);
  });

  it("un toque normal no la saca ni avisa", () => {
    const alSoltar = vi.fn();
    const el = montar(<Prueba alSoltar={alSoltar} />);
    dedo("pointerdown", 200, 100, el);
    dedo("pointerup", 200);
    vi.advanceTimersByTime(1000);
    expect(fuera(el)).toBe(false);
    expect(alSoltar).not.toHaveBeenCalled();
  });

  it("en vertical no sale, aunque luego se vaya de lado: la página se desplaza", () => {
    const el = montar(<Prueba />);
    dedo("pointerdown", 200, 100, el);
    dedo("pointermove", 201, 125);
    dedo("pointermove", 260, 126);
    vi.advanceTimersByTime(1000);
    expect(fuera(el)).toBe(false);
  });

  it("desde el borde de la pantalla el gesto es del sistema", () => {
    const el = montar(<Prueba />);
    dedo("pointerdown", 8, 100, el);
    dedo("pointermove", 60);
    vi.advanceTimersByTime(1000);
    expect(fuera(el)).toBe(false);
  });

  it("`soloTactil`: el ratón no la saca", () => {
    const el = montar(<Prueba soloTactil />);
    dedo("pointerdown", 200, 100, el, { pointerType: "mouse" });
    dedo("pointermove", 260, 100, window, { pointerType: "mouse" });
    expect(fuera(el)).toBe(false);
  });

  it("si el navegador se queda el gesto, avisa de que se canceló", () => {
    const alSoltar = vi.fn();
    const el = montar(<Prueba alSoltar={alSoltar} />);
    dedo("pointerdown", 200, 100, el);
    dedo("pointermove", 220);
    dedo("pointercancel", 220);
    expect(fuera(el)).toBe(false);
    expect(alSoltar).toHaveBeenCalledWith(220, 100, true, el);
  });

  it("puesta, el dedo no desplaza la página; quitada, sí", () => {
    const el = montar(<Prueba />);
    const mover = () => {
      const e = new Event("touchmove", { cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    };
    dedo("pointerdown", 200, 100, el);
    expect(mover()).toBe(false);
    dedo("pointermove", 220);
    expect(mover()).toBe(true);
    dedo("pointerup", 220);
    expect(mover()).toBe(false);
  });

  it("otro dedo no la mueve ni la quita", () => {
    const alMover = vi.fn();
    const el = montar(<Prueba alMover={alMover} />);
    dedo("pointerdown", 200, 100, el);
    dedo("pointermove", 220);
    alMover.mockClear();
    dedo("pointermove", 300, 100, window, { pointerId: 2 });
    dedo("pointerup", 300, 100, window, { pointerId: 2 });
    expect(alMover).not.toHaveBeenCalled();
    expect(fuera(el)).toBe(true);
  });
});

describe("useBarrasConLupa: las barras se abren bajo el dedo", () => {
  const medir = (el: HTMLElement) => {
    el.getBoundingClientRect = () => ({ left: 100, width: 90 }) as DOMRect;
    const barras = [...el.querySelectorAll<HTMLElement>("[data-barra]")];
    barras.forEach((b, i) => {
      Object.defineProperty(b, "offsetLeft", { value: i * 30 });
      Object.defineProperty(b, "offsetWidth", { value: 24 });
    });
    return barras;
  };
  const z = (b: HTMLElement) => Number(b.style.getPropertyValue("--lz") || 1);

  it("la de debajo crece más que la de al lado, y al soltar vuelven", () => {
    const el = montar(<Barras />);
    const b = medir(el);
    dedo("pointerdown", 100, 100, el);
    dedo("pointermove", 112);
    expect(z(b[0]!)).toBeGreaterThan(z(b[1]!));
    expect(z(b[1]!)).toBeGreaterThan(z(b[2]!));
    dedo("pointerup", 112);
    expect(b.map((x) => x.getAttribute("style") ?? "")).toEqual(["", "", ""]);
  });

  it("con movimiento reducido no se mueve ninguna, y la lupa (el valor) sí sale", () => {
    reducido = true;
    const el = montar(<Barras />);
    const b = medir(el);
    dedo("pointerdown", 100, 100, el);
    dedo("pointermove", 112);
    expect(fuera(el)).toBe(true);
    expect(b.map(z)).toEqual([1, 1, 1]);
  });
});
