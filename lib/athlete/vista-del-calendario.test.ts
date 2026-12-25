import { describe, expect, it } from "vitest";

import {
  diasDeLaSemana,
  lunesDe,
  mesDeLaSemana,
  tituloDelDia,
} from "./vista-del-calendario";

const HOY = "2026-10-28"; // miércoles

describe("lunesDe", () => {
  it("da el lunes de la semana, también si la semana cambia de mes", () => {
    expect(lunesDe("2026-10-28")).toBe("2026-10-26");
    expect(lunesDe("2026-10-26")).toBe("2026-10-26");
    expect(lunesDe("2026-11-01")).toBe("2026-10-26"); // domingo
    expect(lunesDe("2026-01-01")).toBe("2025-12-29");
  });

  it("los siete días van de lunes a domingo", () => {
    expect(diasDeLaSemana("2026-10-26")).toEqual([
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
      "2026-10-31",
      "2026-11-01",
    ]);
  });
});

describe("el mes de una semana", () => {
  it("de la semana al mes: el de su jueves", () => {
    expect(mesDeLaSemana("2026-10-26")).toEqual({ year: 2026, month: 10 });
    expect(mesDeLaSemana("2026-09-28")).toEqual({ year: 2026, month: 10 });
    expect(mesDeLaSemana("2025-12-29")).toEqual({ year: 2026, month: 1 });
  });

});

describe("el título del día", () => {
  it("sin coma y sin el año de hoy", () => {
    expect(tituloDelDia("2026-10-22", HOY)).toBe("Jueves 22 de octubre");
    expect(tituloDelDia("2026-11-01", HOY)).toBe("Domingo 1 de noviembre");
  });

  it("con el año solo si es otro", () => {
    expect(tituloDelDia("2027-01-04", HOY)).toBe("Lunes 4 de enero de 2027");
  });
});
