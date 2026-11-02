import { describe, expect, it } from "vitest";

import { carreraDelHero, diasHasta } from "./carrera-objetivo";

const HOY = "2026-11-02";
const ev = (id: string, event_date: string, priority: "A" | "B" | "C") => ({ id, event_date, name: id, priority });

describe("carreraDelHero", () => {
  it("la A más cercana por delante, aunque haya una B o C antes", () => {
    const r = carreraDelHero(
      [ev("c-cerca", "2026-11-10", "C"), ev("a-lejos", "2027-04-01", "A"), ev("a-cerca", "2027-02-01", "A")],
      HOY,
    );
    expect(r).toEqual({ carrera: expect.objectContaining({ id: "a-cerca" }), objetivo: true });
  });

  it("una A pasada no cuenta; sin A por delante, la que viene, sin llamarla objetivo", () => {
    const r = carreraDelHero([ev("a-pasada", "2026-10-01", "A"), ev("b", "2026-12-01", "B")], HOY);
    expect(r).toEqual({ carrera: expect.objectContaining({ id: "b" }), objetivo: false });
  });

  it("la de hoy todavía cuenta", () => {
    expect(carreraDelHero([ev("hoy", HOY, "A")], HOY)?.carrera.id).toBe("hoy");
  });

  it("sin nada por delante, null", () => {
    expect(carreraDelHero([ev("pasada", "2026-09-01", "A")], HOY)).toBeNull();
    expect(carreraDelHero([], HOY)).toBeNull();
  });
});

describe("diasHasta", () => {
  it("cuenta días enteros, cruzando el cambio de hora", () => {
    expect(diasHasta(HOY, HOY)).toBe(0);
    expect(diasHasta("2026-11-03", HOY)).toBe(1);
    expect(diasHasta("2027-04-01", "2027-03-20")).toBe(12);
    expect(diasHasta("2026-10-31", HOY)).toBe(-2);
  });
});
