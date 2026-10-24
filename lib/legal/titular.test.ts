import { describe, expect, it } from "vitest";

import { RESPONSABLE_DE_LOS_DATOS } from "@/lib/altas/cuestionario";

import { CONTACTO_DATOS, OPERADOR_NOMBRE, TITULARES } from "./titular";

describe("titular", () => {
  it("el consentimiento de salud lleva el mismo correo que la ficha legal", () => {
    // `cuestionario.ts` es espejo de las dos apps y no puede importar este
    // fichero: el correo va literal allí, y aquí se vigila que no se separen.
    expect(RESPONSABLE_DE_LOS_DATOS).toContain(CONTACTO_DATOS);
  });

  it("los dos titulares se dicen en una frase", () => {
    expect(TITULARES).toHaveLength(2);
    expect(OPERADOR_NOMBRE).toBe(`${TITULARES[0]} y ${TITULARES[1]}`);
  });
});
