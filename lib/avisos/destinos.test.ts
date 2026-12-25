import { describe, expect, it } from "vitest";

import {
  conOrigen,
  DESDE_AVISOS,
  DESDE_HOY,
  HREF_DE_LA_CARRERA,
  HREF_DE_LAS_INSIGNIAS,
  hrefDeLaSesion,
  hrefDelCalendario,
  VUELTA_A_AVISOS,
  VUELTA_A_HOY,
  vueltaDesde,
  vuelveAAvisos,
} from "./destinos";

describe("de dónde se vino (`?desde=`)", () => {
  it("«avisos» da la vuelta a Avisos: a dónde va y qué dice", () => {
    expect(vueltaDesde("avisos")).toEqual({ href: "/avisos", texto: "Avisos" });
    expect(vueltaDesde(DESDE_AVISOS)).toBe(VUELTA_A_AVISOS);
    expect(vuelveAAvisos("avisos")).toBe(true);
  });

  it("«hoy» da la vuelta a Hoy (la ficha de la sesión le pone el día que se miraba)", () => {
    expect(vueltaDesde("hoy")).toEqual({ href: "/", texto: "Hoy" });
    expect(vueltaDesde(DESDE_HOY)).toBe(VUELTA_A_HOY);
    expect(vuelveAAvisos("hoy")).toBe(false);
  });

  it("sin `desde`, o con uno que no conoce, no dice nada: el destino pinta su vuelta de siempre", () => {
    for (const valor of [undefined, null, "", "Hoy", "Avisos", " avisos", "avisos/", "calendario"]) {
      expect(vueltaDesde(valor)).toBeNull();
      expect(vuelveAAvisos(valor)).toBe(false);
    }
  });

  it("un `desde` repetido en la dirección no cuenta", () => {
    expect(vueltaDesde(["avisos", "hoy"])).toBeNull();
    expect(vueltaDesde(["avisos"])).toBeNull();
  });

  it("de la dirección nunca sale un `href`: ni una ruta, ni otra web, ni una propiedad heredada", () => {
    for (const valor of ["/ajustes", "//otra.web", "https://otra.web", "javascript:alert(1)", "constructor", "toString", "__proto__", "hasOwnProperty"]) {
      expect(vueltaDesde(valor)).toBeNull();
    }
  });
});

describe("los enlaces de los avisos", () => {
  it("la ficha de una sesión lleva el día, cuál de sus sesiones y de dónde se vino", () => {
    const href = hrefDeLaSesion("2026-12-24", "5e510000-0000-4000-8000-000000000003");
    expect(href).toBe("/calendario/dia/2026-12-24?sesion=5e510000-0000-4000-8000-000000000003&desde=avisos");
    const q = new URL(href, "https://nexo.test").searchParams;
    expect(vueltaDesde(q.get("desde"))).toBe(VUELTA_A_AVISOS);
  });

  it("`conOrigen` respeta la consulta y el ancla que ya hubiera, y no repite `desde`", () => {
    expect(conOrigen("/integraciones")).toBe("/integraciones?desde=avisos");
    expect(conOrigen("/ajustes/disponibilidad?paso=2")).toBe("/ajustes/disponibilidad?paso=2&desde=avisos");
    expect(conOrigen("/zonas#umbrales")).toBe("/zonas?desde=avisos#umbrales");
    expect(conOrigen("/coach?desde=hoy")).toBe("/coach?desde=avisos");
    expect(conOrigen(conOrigen("/coach"))).toBe("/coach?desde=avisos");
  });

  it("las pestañas no llevan `desde`: no tienen botón de volver", () => {
    expect(hrefDelCalendario("2026-12-28")).toBe("/calendario?ym=2026-12&dia=2026-12-28");
    expect(HREF_DE_LAS_INSIGNIAS).toBe("/grupo#grupo-insignias");
    expect(HREF_DE_LA_CARRERA).toBe("/preparar-carrera?desde=avisos");
  });
});
