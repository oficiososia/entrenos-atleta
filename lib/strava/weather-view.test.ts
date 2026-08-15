import { describe, it, expect } from "vitest";

import { bandaWbgt, comoRegistroClima } from "./weather-view";

describe("bandaWbgt", () => {
  it("clasifica cada corte de la tabla ACSM 1996 (borde exclusivo por arriba)", () => {
    expect(bandaWbgt(9.9).banda).toBe("bajo");
    expect(bandaWbgt(10).banda).toBe("moderado");
    expect(bandaWbgt(17.9).banda).toBe("moderado");
    expect(bandaWbgt(18).banda).toBe("alto");
    expect(bandaWbgt(22.9).banda).toBe("alto");
    expect(bandaWbgt(23).banda).toBe("muy-alto");
    expect(bandaWbgt(27.9).banda).toBe("muy-alto");
    expect(bandaWbgt(28).banda).toBe("extremo");
    expect(bandaWbgt(40).banda).toBe("extremo");
  });

  it("nunca describe una acción del atleta — ninguna banda dice cancelar ni parar", () => {
    const prohibido = /cancela|no salgas|no entrenes|deber[ií]as parar|para de entrenar/i;
    for (const wbgt of [5, 12, 20, 25, 30]) {
      expect(bandaWbgt(wbgt).descripcion).not.toMatch(prohibido);
    }
  });

  it("los dos casos reales del atleta caen en la banda que se espera (26 ago, 27,2 y 27,3 WBGT)", () => {
    // Del argumento del producto: mismo estrés térmico (~27 WBGT) con
    // termómetros de 28,7 y 31,1 °C — ambos caen en "muy-alto", no "extremo".
    expect(bandaWbgt(27.2).banda).toBe("muy-alto");
    expect(bandaWbgt(27.3).banda).toBe("muy-alto");
  });
});

describe("comoRegistroClima", () => {
  it("null y undefined son ausencia de dato, no un registro roto", () => {
    expect(comoRegistroClima(null)).toBeNull();
    expect(comoRegistroClima(undefined)).toBeNull();
  });

  it("descarta formas que no son un RegistroClimaActividad", () => {
    expect(comoRegistroClima("no soy un objeto")).toBeNull();
    expect(comoRegistroClima({})).toBeNull();
    expect(comoRegistroClima({ version: 2, condicion: {}, wbgt: { wbgtC: 1 } })).toBeNull();
    expect(comoRegistroClima({ version: 1, condicion: null, wbgt: { wbgtC: 1 } })).toBeNull();
    expect(comoRegistroClima({ version: 1, condicion: {}, wbgt: { wbgtC: "27.2" } })).toBeNull();
  });

  it("acepta un registro con la forma mínima esperada", () => {
    const registro = {
      version: 1,
      condicion: { temperaturaC: 28.7, humedadPct: 34 },
      wbgt: { wbgtC: 25.8, metodo: "liljegren", confianza: "alta", motivoConfianza: null },
      coordenadaCapturada: { lat: 40.4, lon: -3.7 },
      instanteConsultadoIso: "2026-07-24T09:00:00",
    };
    expect(comoRegistroClima(registro)).toEqual(registro);
  });
});
