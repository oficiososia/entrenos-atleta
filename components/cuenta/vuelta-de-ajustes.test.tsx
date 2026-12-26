import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { conOrigen } from "@/lib/avisos/destinos";

let direccion = new URLSearchParams();
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useSearchParams: () => direccion,
}));

import { VueltaDeAjustes } from "./vuelta-de-ajustes";
import { VueltaDeLaDireccion } from "./vuelta-de-la-direccion";

/** A dónde va y qué dice el enlace pintado. */
function leer(html: string) {
  return { href: /href="([^"]*)"/.exec(html)?.[1], texto: html.replace(/<[^>]*>/g, "").trim() };
}
const deLaPagina = (desde: string | string[] | undefined) => leer(renderToStaticMarkup(<VueltaDeAjustes desde={desde} />));
const delEsqueleto = () => leer(renderToStaticMarkup(<VueltaDeLaDireccion />));

const AJUSTES = { href: "/ajustes", texto: "Ajustes" };

describe("la vuelta de Integraciones y Disponibilidad", () => {
  beforeEach(() => {
    direccion = new URLSearchParams();
  });

  it("sin origen, a Ajustes: la de siempre", () => {
    expect(deLaPagina(undefined)).toEqual(AJUSTES);
    expect(delEsqueleto()).toEqual(AJUSTES);
  });

  it.each(["/integraciones", "/ajustes/disponibilidad"])("desde Avisos (%s), a Avisos", (ruta) => {
    direccion = new URL(conOrigen(ruta), "http://x").searchParams;
    expect(deLaPagina(direccion.get("desde") ?? undefined)).toEqual({ href: "/avisos", texto: "Avisos" });
    expect(delEsqueleto()).toEqual({ href: "/avisos", texto: "Avisos" });
  });

  it("los demás orígenes del mapa único valen también", () => {
    expect(deLaPagina("hoy")).toEqual({ href: "/", texto: "Hoy" });
    expect(deLaPagina("grupo")).toEqual({ href: "/grupo", texto: "Grupo" });
  });

  it("un origen inventado o repetido no se cuela: a Ajustes, igual en la página y en el esqueleto", () => {
    expect(deLaPagina("https://malo.example")).toEqual(AJUSTES);
    direccion = new URLSearchParams("desde=https://malo.example");
    expect(delEsqueleto()).toEqual(AJUSTES);
    expect(deLaPagina(["avisos", "hoy"])).toEqual(AJUSTES);
    direccion = new URLSearchParams("desde=avisos&desde=hoy");
    expect(delEsqueleto()).toEqual(AJUSTES);
  });

  it("los otros parámetros de Integraciones (el OAuth y el paso) no la cambian", () => {
    direccion = new URLSearchParams("icu=conectado&paso=icu-reloj");
    expect(delEsqueleto()).toEqual(AJUSTES);
  });
});
