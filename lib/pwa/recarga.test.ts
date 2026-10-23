import { describe, expect, it } from "vitest";

import { decidirRecarga } from "./recarga";

describe("decidirRecarga", () => {
  it("primera instalación del service worker: no recarga", () => {
    expect(decidirRecarga({ habiaControlador: false, formularioAMedias: false })).toBe("nada");
    expect(decidirRecarga({ habiaControlador: false, formularioAMedias: true })).toBe("nada");
  });
  it("versión nueva y nada a medias: recarga", () => {
    expect(decidirRecarga({ habiaControlador: true, formularioAMedias: false })).toBe("recargar");
  });
  it("versión nueva con un formulario a medias: espera a la siguiente navegación", () => {
    expect(decidirRecarga({ habiaControlador: true, formularioAMedias: true })).toBe("esperar");
  });
});
