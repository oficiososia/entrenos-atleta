import { describe, expect, it } from "vitest";

import { enLaRejilla, hrefDia, hrefSemanaDeLaAgenda, lunesDelMes, vistaDeLaAgenda } from "./agenda-url";

const HOY = "2026-12-23";

describe("vistaDeLaAgenda", () => {
  it("sin nada: el mes de hoy con hoy elegido", () => {
    expect(vistaDeLaAgenda({}, HOY)).toEqual({ modo: "mes", year: 2026, month: 12, dia: HOY });
  });

  it("un mes sin día: hoy si cae en él; si no, el día 1", () => {
    expect(vistaDeLaAgenda({ ym: "2026-12" }, HOY).dia).toBe(HOY);
    expect(vistaDeLaAgenda({ ym: "2027-01" }, HOY)).toEqual({ modo: "mes", year: 2027, month: 1, dia: "2027-01-01" });
  });

  it("respeta el día pedido si es una casilla de la rejilla (también las grises)", () => {
    expect(vistaDeLaAgenda({ ym: "2026-12", dia: "2027-01-02" }, HOY).dia).toBe("2027-01-02");
    expect(vistaDeLaAgenda({ ym: "2026-12", dia: "2027-02-02" }, HOY).dia).toBe(HOY);
  });

  it("los enlaces de antes (`vista=mes`) siguen abriendo el mes", () => {
    expect(vistaDeLaAgenda({ vista: "mes", ym: "2026-10" }, HOY)).toMatchObject({ modo: "mes", month: 10 });
  });

  it("la semana: el mes de su jueves y, dentro, hoy o el lunes", () => {
    // 28 dic – 3 ene: su jueves es el 31 de diciembre.
    expect(vistaDeLaAgenda({ vista: "semana", sem: "2027-01-02" }, HOY)).toEqual({
      modo: "semana",
      year: 2026,
      month: 12,
      dia: "2026-12-28",
    });
    expect(vistaDeLaAgenda({ vista: "semana", sem: "2026-12-21" }, HOY).dia).toBe(HOY);
    expect(vistaDeLaAgenda({ vista: "semana", sem: "2026-12-21", dia: "2026-12-26" }, HOY).dia).toBe("2026-12-26");
  });

  it("lo que no se entiende cae en hoy", () => {
    expect(vistaDeLaAgenda({ ym: "2026-13", dia: "2026-02-30" }, HOY)).toEqual({ modo: "mes", year: 2026, month: 12, dia: HOY });
  });
});

describe("la rejilla del mes", () => {
  it("diciembre de 2026: cinco semanas, del 30 nov al 3 ene", () => {
    expect(lunesDelMes(2026, 12)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(enLaRejilla("2026-11-30", 2026, 12)).toBe(true);
    expect(enLaRejilla("2027-01-04", 2026, 12)).toBe(false);
  });

  it("las direcciones", () => {
    expect(hrefDia("2026-12-19")).toBe("/calendario?ym=2026-12&dia=2026-12-19");
    expect(hrefSemanaDeLaAgenda("2026-12-24")).toBe("/calendario?vista=semana&sem=2026-12-21&dia=2026-12-24");
  });
});
