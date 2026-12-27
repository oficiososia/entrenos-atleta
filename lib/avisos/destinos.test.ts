import { describe, expect, it } from "vitest";

import { hrefDeLaActividad, hrefDeLaFicha } from "@/lib/detalle-sesion/enlace";

import {
  conOrigen,
  DESDE_AVISOS,
  DESDE_CALENDARIO,
  DESDE_SEMANA,
  DESDE_CHAT,
  DESDE_GRUPO,
  DESDE_HOY,
  DESDE_MENSAJES,
  HREF_DE_LA_CARRERA,
  HREF_DE_LAS_INSIGNIAS,
  hrefDeLaSesion,
  hrefDelCalendario,
  VUELTA_A_AVISOS,
  VUELTA_A_CALENDARIO,
  VUELTA_A_CHAT,
  VUELTA_A_GRUPO,
  VUELTA_A_HOY,
  VUELTA_A_SEMANA,
  VUELTA_A_MENSAJES,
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

  it("«mensajes» da la vuelta a la lista de conversaciones de Grupo (lo ponen sus dos filas)", () => {
    expect(vueltaDesde("mensajes")).toEqual({ href: "/grupo/mensajes", texto: "Mensajes" });
    expect(vueltaDesde(DESDE_MENSAJES)).toBe(VUELTA_A_MENSAJES);
    expect(vuelveAAvisos("mensajes")).toBe(false);
  });

  it("«grupo» da la vuelta a la pestaña Grupo", () => {
    expect(vueltaDesde("grupo")).toEqual({ href: "/grupo", texto: "Grupo" });
    expect(vueltaDesde(DESDE_GRUPO)).toBe(VUELTA_A_GRUPO);
    expect(vuelveAAvisos("grupo")).toBe(false);
  });

  it("«chat» da la vuelta a la conversación con el entrenador (lo pone la sesión citada)", () => {
    expect(vueltaDesde("chat")).toEqual({ href: "/coach", texto: "Chat" });
    expect(vueltaDesde(DESDE_CHAT)).toBe(VUELTA_A_CHAT);
    expect(vuelveAAvisos("chat")).toBe(false);
    // De punta a punta: el enlace de la tarjeta y lo que entiende la ficha al llegar.
    const href = hrefDeLaFicha("2026-12-24", { sesion: "a-1", desde: DESDE_CHAT });
    expect(href).toBe("/calendario/dia/2026-12-24?sesion=a-1&desde=chat");
    expect(vueltaDesde(new URL(href, "https://nexo.test").searchParams.get("desde"))).toBe(VUELTA_A_CHAT);
  });

  it("«calendario» da la vuelta al Calendario (lo pone la actividad abierta desde el día)", () => {
    expect(vueltaDesde("calendario")).toEqual({ href: "/calendario", texto: "Calendario" });
    const href = hrefDeLaActividad("i123", { desde: DESDE_CALENDARIO });
    expect(vueltaDesde(new URL(href, "https://nexo.test").searchParams.get("desde"))).toBe(VUELTA_A_CALENDARIO);
  });

  it("«semana» da la vuelta a la Semana del Calendario (lo pone la sesión abierta desde ella)", () => {
    const href = hrefDeLaFicha("2026-12-24", { sesion: "a-1", desde: DESDE_SEMANA });
    expect(href).toBe("/calendario/dia/2026-12-24?sesion=a-1&desde=semana");
    expect(vueltaDesde(new URL(href, "https://nexo.test").searchParams.get("desde"))).toBe(VUELTA_A_SEMANA);
  });

  it("los chats vuelven a donde se vino, y sin `desde` a su sitio de siempre", () => {
    // `/coach`: `vueltaDesde(desde) ?? VUELTA_A_HOY`; `/grupo/chat`: `?? VUELTA_A_GRUPO`.
    for (const [desde, texto, href] of [
      ["mensajes", "Mensajes", "/grupo/mensajes"],
      ["avisos", "Avisos", "/avisos"],
      ["hoy", "Hoy", "/"],
      ["grupo", "Grupo", "/grupo"],
      ["chat", "Chat", "/coach"],
    ] as const) {
      expect(vueltaDesde(desde) ?? VUELTA_A_HOY).toEqual({ href, texto });
      expect(vueltaDesde(desde) ?? VUELTA_A_GRUPO).toEqual({ href, texto });
    }
    expect(vueltaDesde(undefined) ?? VUELTA_A_HOY).toBe(VUELTA_A_HOY);
    expect(vueltaDesde("otra-cosa") ?? VUELTA_A_GRUPO).toBe(VUELTA_A_GRUPO);
  });

  it("sin `desde`, o con uno que no conoce, no dice nada: el destino pinta su vuelta de siempre", () => {
    for (const valor of [undefined, null, "", "Hoy", "Avisos", " avisos", "avisos/", "Calendario", "Mensajes", "/avisos", "/grupo/mensajes"]) {
      expect(vueltaDesde(valor)).toBeNull();
      expect(vuelveAAvisos(valor)).toBe(false);
    }
  });

  it("un `desde` repetido en la dirección no cuenta", () => {
    expect(vueltaDesde(["avisos", "hoy"])).toBeNull();
    expect(vueltaDesde(["avisos"])).toBeNull();
    expect(vueltaDesde(["mensajes", "avisos"])).toBeNull();
  });

  it("de la dirección nunca sale un `href`: ni una ruta, ni otra web, ni una propiedad heredada", () => {
    for (const valor of ["/ajustes", "//otra.web", "https://otra.web", "https://otra.parte", "javascript:alert(1)", "constructor", "toString", "__proto__", "hasOwnProperty"]) {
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
