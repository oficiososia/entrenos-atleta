import { describe, expect, it } from "vitest";

import { INTERVALO_REFRESCO_MS, tocaRefrescar } from "./refresco-al-volver";

const base = { ultimo: 0, ahora: INTERVALO_REFRESCO_MS, visible: true, enLinea: true, escribiendo: false };

describe("tocaRefrescar", () => {
  it("refresca pasados 5 minutos desde la última carga", () => {
    expect(tocaRefrescar(base)).toBe(true);
  });
  it("no refresca antes de 5 minutos (sin martillear la base)", () => {
    expect(tocaRefrescar({ ...base, ahora: INTERVALO_REFRESCO_MS - 1 })).toBe(false);
  });
  it("no refresca con la pestaña oculta, sin red o escribiendo", () => {
    expect(tocaRefrescar({ ...base, visible: false })).toBe(false);
    expect(tocaRefrescar({ ...base, enLinea: false })).toBe(false);
    expect(tocaRefrescar({ ...base, escribiendo: true })).toBe(false);
  });
  it("sin marca de carga no refresca (la pantalla aún no ha contado)", () => {
    expect(tocaRefrescar({ ...base, ultimo: undefined })).toBe(false);
  });
});
