// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { claveDelAparato, MaterialParaTachar, tachadasDe, TEXTO_DEL_APARATO, type GrupoParaTachar } from "./material-para-tachar";

/*
 * LA LISTA DE MATERIAL PARA TACHAR (mejora 9): lo tachado se queda en el aparato
 * (`localStorage`) y en ningún otro sitio; sin almacenamiento, funciona igual sin guardar; en
 * el HTML del servidor (y del papel), nada tachado.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const GRUPOS: GrupoParaTachar[] = [
  { clave: "antes", titulo: "Antes de la salida", cosas: [{ clave: "dorsal", texto: "Dorsal e imperdibles" }, { clave: "documento", texto: "Documento de identidad" }] },
  { clave: "carrera", titulo: "En carrera", cosas: [{ clave: "hidratos_propios", texto: "Tus hidratos de carrera", detalle: "4 × Gel" }] },
];

let raiz: Root | null = null;
let caja: HTMLDivElement;

function pintar() {
  caja = document.createElement("div");
  document.body.append(caja);
  raiz = createRoot(caja);
  act(() => raiz!.render(<MaterialParaTachar id="inf-1" grupos={GRUPOS} />));
}

const casilla = (texto: string) => [...caja.querySelectorAll("label")].find((l) => l.textContent?.includes(texto))!.querySelector("input")!;

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  caja?.remove();
  vi.restoreAllMocks();
});

describe("MaterialParaTachar", () => {
  it("cada cosa con su casilla, por grupos, con su detalle; nada tachado al empezar", () => {
    pintar();
    expect([...caja.querySelectorAll("h3")].map((h) => h.textContent)).toEqual(["Antes de la salida", "En carrera"]);
    expect(caja.querySelectorAll('input[type="checkbox"]')).toHaveLength(3);
    expect([...caja.querySelectorAll("input")].every((i) => !i.checked)).toBe(true);
    expect(caja.textContent).toContain("4 × Gel");
    expect(caja.textContent).toContain(TEXTO_DEL_APARATO);
  });

  it("tachar se guarda en el aparato y vuelve al abrir otra vez; destachar lo quita", () => {
    pintar();
    act(() => casilla("Dorsal").click());
    expect(casilla("Dorsal").checked).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(claveDelAparato("inf-1"))!)).toEqual(["dorsal"]);
    // Otra vez la página: sigue tachado.
    act(() => raiz!.unmount());
    caja.remove();
    pintar();
    expect(casilla("Dorsal").checked).toBe(true);
    expect(casilla("Documento").checked).toBe(false);
    act(() => casilla("Dorsal").click());
    expect(JSON.parse(window.localStorage.getItem(claveDelAparato("inf-1"))!)).toEqual([]);
  });

  it("no envía nada: ni red, ni cookies; solo su clave en el aparato", () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("sin red")));
    const beacon = vi.fn();
    Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
    pintar();
    act(() => casilla("Documento").click());
    act(() => casilla("hidratos").click());
    expect(fetch).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
    expect(document.cookie).toBe("");
    expect(Object.keys(window.localStorage)).toEqual([claveDelAparato("inf-1")]);
  });

  it("sin almacenamiento (bloqueado o lleno), funciona igual sin guardar", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    pintar();
    act(() => casilla("Dorsal").click());
    expect(casilla("Dorsal").checked).toBe(true);
    act(() => casilla("Dorsal").click());
    expect(casilla("Dorsal").checked).toBe(false);
  });

  it("en el HTML del servidor (el que se imprime sin tocar nada), todas las casillas vacías", () => {
    window.localStorage.setItem(claveDelAparato("inf-1"), JSON.stringify(["dorsal"]));
    const html = renderToStaticMarkup(<MaterialParaTachar id="inf-1" grupos={GRUPOS} />);
    expect(html.match(/type="checkbox"/g)).toHaveLength(3);
    expect(html).not.toMatch(/checked/);
  });

  it("tachadasDe: lo que no es una lista de textos, nada", () => {
    expect([...tachadasDe('["a","b"]')]).toEqual(["a", "b"]);
    for (const x of [null, "", "{", '{"a":1}', "[1,2]"]) expect([...tachadasDe(x)].length).toBe(0);
  });
});
