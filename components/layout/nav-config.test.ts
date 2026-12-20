import { describe, expect, it } from "vitest";

import { NAV_PESTANAS, NAV_PRINCIPAL, esEntradaActiva } from "@/components/layout/nav-config";

describe("la pestaña «Grupo» (era «Coach» hasta el 1-nov-2026)", () => {
  const grupo = NAV_PRINCIPAL.find((i) => i.id === "grupo")!;

  it("existe, abre /grupo y ya no hay pestaña «Coach»", () => {
    expect(grupo).toMatchObject({ href: "/grupo", label: "Grupo" });
    expect(NAV_PESTANAS.map((i) => i.label)).toEqual(["Calendario", "Grupo", "Hoy", "Analítica", "Ajustes"]);
    expect(NAV_PESTANAS.some((i) => i.label === "Coach" || i.id === "coach")).toBe(false);
  });

  it("se enciende en /grupo y en /coach (el chat es su segunda vista)", () => {
    expect(esEntradaActiva(grupo, "/grupo")).toBe(true);
    expect(esEntradaActiva(grupo, "/coach")).toBe(true);
    expect(esEntradaActiva(grupo, "/coaching")).toBe(false);
    expect(esEntradaActiva(grupo, "/")).toBe(false);
  });

  it("las demás siguen con su regla («/» exacta)", () => {
    const hoy = NAV_PRINCIPAL.find((i) => i.id === "hoy")!;
    expect(esEntradaActiva(hoy, "/")).toBe(true);
    expect(esEntradaActiva(hoy, "/grupo")).toBe(false);
  });
});

describe("Hoy en el centro de la barra del móvil (Amanecer, 2-nov-2026)", () => {
  it("es la única central y va en medio de las cinco", () => {
    expect(NAV_PESTANAS.filter((i) => i.central).map((i) => i.id)).toEqual(["hoy"]);
    expect(NAV_PESTANAS[2].id).toBe("hoy");
  });

  it("la barra lateral conserva su orden, con Hoy primero", () => {
    expect(NAV_PRINCIPAL.map((i) => i.id)).toEqual(["hoy", "calendario", "grupo", "analitica"]);
  });
});

describe("la barra lateral del estilo iPhone (20-dic-2026)", () => {
  it("lleva todas las secciones, con Mis rutas y Dónde entrenar propias y Ajustes al final", async () => {
    const { NAV_LATERAL } = await import("@/components/layout/nav-config");
    expect(NAV_LATERAL.map((i) => i.id)).toEqual([
      "hoy", "calendario", "analitica", "actividades", "zonas", "objetivos",
      "grupo", "chat", "rutas", "donde-entrenar", "ajustes",
    ]);
    const grupo = NAV_LATERAL.find((i) => i.id === "grupo")!;
    const chat = NAV_LATERAL.find((i) => i.id === "chat")!;
    expect(esEntradaActiva(grupo, "/coach")).toBe(false);
    expect(esEntradaActiva(chat, "/coach")).toBe(true);
  });
});
