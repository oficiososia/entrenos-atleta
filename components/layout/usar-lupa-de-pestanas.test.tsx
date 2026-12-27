// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useLupaDePestanas } from "./usar-lupa-de-pestanas";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let caja: HTMLElement;
const alElegir = vi.fn();
const RUTAS = ["/calendario", "/grupo", "/", "/analitica", "/ajustes"];

function Barra() {
  return (
    <nav ref={useLupaDePestanas(alElegir)}>
      {RUTAS.map((h) => (
        <a key={h} href={h}>
          {h}
        </a>
      ))}
    </nav>
  );
}

/** Cinco pestañas de 78 px en una pantalla de 390; la barra empieza en y = 760. */
function montar() {
  act(() => raiz.render(<Barra />));
  const nav = caja.querySelector("nav")!;
  nav.getBoundingClientRect = () => ({ left: 0, right: 390, top: 760, bottom: 844, width: 390, height: 84 }) as DOMRect;
  const as = [...nav.querySelectorAll("a")];
  as.forEach((a, i) => {
    a.getBoundingClientRect = () => ({ left: i * 78, right: i * 78 + 78, width: 78, top: 760, bottom: 810, height: 50 }) as DOMRect;
  });
  return { nav, as };
}
const dedo = (tipo: string, x: number, y: number, en: EventTarget = window, pointerType = "touch") => {
  const e = new MouseEvent(tipo, { clientX: x, clientY: y, bubbles: true });
  for (const [k, v] of Object.entries({ pointerId: 1, isPrimary: true, pointerType })) Object.defineProperty(e, k, { value: v });
  en.dispatchEvent(e);
};
const encendida = (as: HTMLElement[]) => as.filter((a) => a.hasAttribute("data-bajo-el-dedo")).map((a) => a.getAttribute("href"));

beforeEach(() => {
  alElegir.mockClear();
  window.innerWidth = 390;
  window.matchMedia = (() => ({ matches: false })) as unknown as typeof window.matchMedia;
  caja = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caja);
});
afterEach(() => {
  act(() => raiz.unmount());
  caja.remove();
});

describe("useLupaDePestanas", () => {
  it("al recorrer la barra crece la de debajo, sus vecinas menos, y al levantar se abre", () => {
    const { nav, as } = montar();
    dedo("pointerdown", 195, 780, nav);
    dedo("pointermove", 230, 780);
    dedo("pointermove", 273, 780);
    expect(encendida(as)).toEqual(["/analitica"]);
    const z = as.map((a) => Number(a.style.getPropertyValue("--z")));
    expect(z[3]).toBeGreaterThan(z[2]!);
    expect(z[2]).toBeGreaterThan(z[1]!);
    dedo("pointerup", 273, 780);
    expect(alElegir).toHaveBeenCalledExactlyOnceWith("/analitica");
    expect(encendida(as)).toEqual([]);
    expect(as.map((a) => a.style.getPropertyValue("--z"))).toEqual(["", "", "", "", ""]);
  });

  it("un toque normal no pasa por aquí: lo abre su enlace", () => {
    const { nav } = montar();
    dedo("pointerdown", 195, 780, nav);
    dedo("pointermove", 200, 781);
    dedo("pointerup", 200, 781);
    expect(alElegir).not.toHaveBeenCalled();
    expect(nav.hasAttribute("data-lupa")).toBe(false);
  });

  it("si el dedo se va hacia arriba, no elige ninguna", () => {
    const { nav, as } = montar();
    dedo("pointerdown", 195, 780, nav);
    dedo("pointermove", 240, 780);
    dedo("pointermove", 240, 600);
    expect(encendida(as)).toEqual([]);
    dedo("pointerup", 240, 600);
    expect(alElegir).not.toHaveBeenCalled();
  });

  it("un gesto cancelado y el ratón, tampoco", () => {
    const { nav } = montar();
    dedo("pointerdown", 195, 780, nav);
    dedo("pointermove", 240, 780);
    dedo("pointercancel", 240, 780);
    dedo("pointerdown", 195, 780, nav, "mouse");
    dedo("pointermove", 300, 780, window, "mouse");
    dedo("pointerup", 300, 780, window, "mouse");
    expect(alElegir).not.toHaveBeenCalled();
  });
});
