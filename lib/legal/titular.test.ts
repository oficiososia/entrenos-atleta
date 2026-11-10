import { describe, expect, it } from "vitest";

import { RESPONSABLE_DE_LOS_DATOS } from "@/lib/altas/cuestionario";

import {
  CONTACTO_DATOS,
  DOMICILIO_TITULARES,
  NIF_TITULARES,
  OPERADOR_NOMBRE,
  TITULARES,
  avisoLegalCompleto,
  datosLegalesCompletos,
  porCompletar,
} from "./titular";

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

  it("lo que falta sale como marcador visible, nunca inventado", () => {
    expect(porCompletar("x")).toBe("[POR COMPLETAR: x]");
    for (const v of [...NIF_TITULARES, DOMICILIO_TITULARES]) expect(v).toMatch(/^\[POR COMPLETAR: .+\]$/);
  });

  it("política y términos completos; el aviso legal no, hasta tener NIF y domicilio", () => {
    expect(datosLegalesCompletos()).toBe(true);
    expect(avisoLegalCompleto()).toBe(false);
  });
});
