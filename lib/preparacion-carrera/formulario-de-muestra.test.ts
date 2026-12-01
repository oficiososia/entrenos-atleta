import { describe, expect, it } from "vitest";

import { formularioDeMuestra } from "./formulario-de-muestra";

describe("el formulario público de muestra (solo en local)", () => {
  it("solo con PREPARAR_DE_MUESTRA=1 y nunca en la producción de Vercel", () => {
    expect(formularioDeMuestra({})).toBeNull();
    expect(formularioDeMuestra({ PREPARAR_DE_MUESTRA: "true" })).toBeNull();
    expect(formularioDeMuestra({ PREPARAR_DE_MUESTRA: "1", VERCEL_ENV: "production" })).toBeNull();
    expect(formularioDeMuestra({ PREPARAR_DE_MUESTRA: "1", VERCEL_ENV: "preview" })).toMatchObject({ responsable: "Lucía Ejemplo" });
    expect(formularioDeMuestra({ PREPARAR_DE_MUESTRA: "1" })).not.toBeNull();
  });
});
