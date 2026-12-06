// @vitest-environment jsdom
// El recordatorio de «Para llevar» (6-dic): al bajar y perder de vista el botón, una burbuja; cerrada o usada, no vuelve.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { filaConManana } from "@/lib/preparacion-carrera/exportar/muestra-para-tests";
import { planParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";

import { CLAVE_DEL_RECORDATORIO, ParaLlevar, textoDelRecordatorio } from "./para-llevar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Un IntersectionObserver de mentira: `mover(arriba)` dice si el botón quedó por encima de la pantalla. */
let avisar: ((arriba: boolean) => void) | null = null;
class ObservadorFalso {
  constructor(private cb: IntersectionObserverCallback) {
    avisar = (arriba) => this.cb([{ isIntersecting: !arriba, boundingClientRect: { top: arriba ? -200 : 100 } } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
  observe() {}
  disconnect() {}
}

let caja: HTMLDivElement;
let raiz: Root;
const burbuja = () => caja.querySelector("[data-recordatorio-para-llevar]");
const mover = (arriba: boolean) => act(() => avisar!(arriba));

beforeEach(() => {
  localStorage.clear();
  avisar = null;
  (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = ObservadorFalso;
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  caja = document.createElement("div");
  document.body.appendChild(caja);
  raiz = createRoot(caja);
});
afterEach(() => {
  act(() => raiz.unmount());
  caja.remove();
});

const plan = () => planParaLlevar(filaConManana())!;

describe("el recordatorio de «Para llevar»", () => {
  it("sale solo al perder de vista el botón por arriba, y se va al volver", () => {
    act(() => raiz.render(<ParaLlevar plan={plan()} imagenes="/x/dia.png" destacado />));
    expect(burbuja()).toBeNull();
    mover(true);
    expect(burbuja()?.textContent).toContain("ficha del día");
    mover(false);
    expect(burbuja()).toBeNull();
  });

  it("con la ✕ se cierra y no vuelve en este navegador (solo una marca de «visto»)", () => {
    act(() => raiz.render(<ParaLlevar plan={plan()} imagenes="/x/dia.png" destacado />));
    mover(true);
    act(() => (caja.querySelector('[aria-label="Cerrar el recordatorio"]') as HTMLButtonElement).click());
    expect(burbuja()).toBeNull();
    expect(localStorage.getItem(CLAVE_DEL_RECORDATORIO)).toBe("1");
    expect(localStorage.length).toBe(1);
    mover(false);
    mover(true);
    expect(burbuja()).toBeNull();
  });

  it("su botón abre «Para llevar» y tampoco vuelve", () => {
    act(() => raiz.render(<ParaLlevar plan={plan()} imagenes="/x/dia.png" destacado />));
    mover(true);
    act(() => (burbuja()!.querySelector("button[aria-haspopup='dialog']") as HTMLButtonElement).click());
    expect(caja.querySelector("dialog")?.hasAttribute("open")).toBe(true);
    expect(localStorage.getItem(CLAVE_DEL_RECORDATORIO)).toBe("1");
  });

  it("ya visto antes, o sin `destacado` (Nexo con sesión), no sale", () => {
    localStorage.setItem(CLAVE_DEL_RECORDATORIO, "1");
    act(() => raiz.render(<ParaLlevar plan={plan()} imagenes="/x/dia.png" destacado />));
    expect(avisar).toBeNull();
    localStorage.clear();
    act(() => raiz.render(<ParaLlevar plan={plan()} />));
    expect(avisar).toBeNull();
  });

  it("el texto nombra el reloj solo si hay entreno para el reloj", () => {
    expect(textoDelRecordatorio(true)).toContain("reloj");
    expect(textoDelRecordatorio(false)).not.toContain("reloj");
    expect(textoDelRecordatorio(false)).not.toMatch(/IA|revis/);
  });
});
