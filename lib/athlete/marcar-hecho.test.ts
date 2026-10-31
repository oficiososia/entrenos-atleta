import { describe, expect, it } from "vitest";

import {
  TEXTO_HECHO_DE_HOY,
  TEXTO_MARCAR_HECHO,
  esLaUltimaPendiente,
  presentacionDelHecho,
  textoDelHecho,
} from "./marcar-hecho";

describe("presentacionDelHecho", () => {
  it("hoy y la única pendiente: principal y fija abajo", () => {
    expect(presentacionDelHecho({ esHoy: true, status: "planned", pendientesDelDia: 1 })).toBe("fija");
  });

  it("hoy con varias pendientes: principal en línea, ninguna fija", () => {
    expect(presentacionDelHecho({ esHoy: true, status: "planned", pendientesDelDia: 2 })).toBe("principal");
    expect(presentacionDelHecho({ esHoy: true, status: "planned", pendientesDelDia: 3 })).toBe("principal");
  });

  it("un día pasado o futuro: como siempre, aunque esté pendiente", () => {
    expect(presentacionDelHecho({ esHoy: false, status: "planned", pendientesDelDia: 1 })).toBe("normal");
  });

  it("hoy, pero omitida o ya hecha: como siempre", () => {
    expect(presentacionDelHecho({ esHoy: true, status: "skipped", pendientesDelDia: 0 })).toBe("normal");
    expect(presentacionDelHecho({ esHoy: true, status: "completed", pendientesDelDia: 1 })).toBe("normal");
  });
});

describe("textoDelHecho", () => {
  it("el de hoy solo cuando es la acción principal", () => {
    expect(textoDelHecho("normal")).toBe(TEXTO_MARCAR_HECHO);
    expect(textoDelHecho("principal")).toBe(TEXTO_HECHO_DE_HOY);
    expect(textoDelHecho("fija")).toBe(TEXTO_HECHO_DE_HOY);
  });
});

describe("esLaUltimaPendiente", () => {
  it("se celebra la última pendiente del día", () => {
    expect(esLaUltimaPendiente({ status: "planned", pendientesDelDia: 1 })).toBe(true);
  });

  it("no si quedan más, ni si la sesión no estaba pendiente", () => {
    expect(esLaUltimaPendiente({ status: "planned", pendientesDelDia: 2 })).toBe(false);
    expect(esLaUltimaPendiente({ status: "skipped", pendientesDelDia: 0 })).toBe(false);
    expect(esLaUltimaPendiente({ status: "skipped", pendientesDelDia: 1 })).toBe(false);
  });
});
