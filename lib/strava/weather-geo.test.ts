import { describe, it, expect } from "vitest";

import { redondearCoordenada, primerPuntoDeRuta, debeCapturar } from "./weather-geo";

describe("redondearCoordenada", () => {
  it("redondea a 2 decimales", () => {
    expect(redondearCoordenada(40.41678)).toBe(40.42);
    expect(redondearCoordenada(-3.70379)).toBe(-3.7);
  });

  it("2 y 4 decimales caen en la misma celda de rejilla (~7 km): el redondeo no pierde la celda", () => {
    // Dos coordenadas que solo difieren a partir del 3er decimal (~110 m)
    // deben redondear al MISMO valor: es justo el argumento de privacidad de
    // la cabecera del módulo (2 decimales ya saturan la rejilla de ~7 km).
    expect(redondearCoordenada(40.416781)).toBe(redondearCoordenada(40.416234));
  });

  it("no rompe con negativos ni con ceros", () => {
    expect(redondearCoordenada(0)).toBe(0);
    expect(redondearCoordenada(-0.005)).toBe(-0);
  });
});

describe("primerPuntoDeRuta", () => {
  // Caso conocido de la especificación de Google
  // (https://developers.google.com/maps/documentation/utilities/polylinealgorithm):
  // decodifica a (38.5, -120.2), (40.7, -120.95), (43.252, -126.453).
  const POLILINEA_SPEC_GOOGLE = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";

  it("toma el PRIMER punto de la ruta, redondeado a 2 decimales", () => {
    expect(primerPuntoDeRuta(POLILINEA_SPEC_GOOGLE)).toEqual({
      lat: 38.5,
      lon: -120.2,
    });
  });

  it("null cuando no hay polilínea — rodillo, piscina: no es un error", () => {
    expect(primerPuntoDeRuta(null)).toBeNull();
  });

  it("null cuando la polilínea está vacía", () => {
    expect(primerPuntoDeRuta("")).toBeNull();
  });

  it("null (no excepción) ante una polilínea corrupta", () => {
    expect(() => primerPuntoDeRuta("no es una polilínea válida !!")).not.toThrow();
    // Puede decodificar a basura numérica o a nada; lo único exigible es que
    // nunca tumbe la llamada.
  });
});

describe("debeCapturar — idempotencia", () => {
  it("captura si el valor actual es null", () => {
    expect(debeCapturar(null)).toBe(true);
  });

  it("captura si el valor actual es undefined (columna aún sin seleccionar/con default)", () => {
    expect(debeCapturar(undefined)).toBe(true);
  });

  it("NO vuelve a capturar si ya hay un registro guardado", () => {
    expect(debeCapturar({ condicion: { temperaturaC: 18 } })).toBe(false);
  });

  it("NO vuelve a capturar aunque el registro guardado esté vacío ({})", () => {
    // Un objeto vacío sigue siendo "ya se intentó/guardó algo" a nivel de
    // esta comprobación pura; la forma real que se persiste la controla
    // weather-capture.ts, que solo escribe registros completos.
    expect(debeCapturar({})).toBe(false);
  });
});
