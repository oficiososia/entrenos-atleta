import { describe, it, expect } from "vitest";

import { decodePolyline } from "./polyline";

/**
 * `decodePolyline` es un algoritmo cerrado y bien especificado (encoded
 * polyline de Google) — se testea contra el caso de ejemplo de la propia
 * especificación, no contra datos inventados:
 * https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 *
 * Lo consume `lib/strava/weather-capture.ts` para sacar el punto de arranque
 * de una actividad (`map_polyline` → primer [lat, lng]), de ahí que quede
 * cubierto aquí con el mismo rigor que cualquier otra pieza pura del motor.
 */
describe("decodePolyline", () => {
  it("decodifica el caso de ejemplo de la especificación de Google", () => {
    const encoded = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
    const puntos = decodePolyline(encoded);

    expect(puntos).toHaveLength(3);
    const [[lat0, lng0], [lat1, lng1], [lat2, lng2]] = puntos;
    expect(lat0).toBeCloseTo(38.5, 5);
    expect(lng0).toBeCloseTo(-120.2, 5);
    expect(lat1).toBeCloseTo(40.7, 5);
    expect(lng1).toBeCloseTo(-120.95, 5);
    expect(lat2).toBeCloseTo(43.252, 5);
    expect(lng2).toBeCloseTo(-126.453, 5);
  });

  it("cadena vacía decodifica a ninguna coordenada", () => {
    expect(decodePolyline("")).toEqual([]);
  });

  it("un único punto codificado decodifica a un único punto", () => {
    // Punto (0, 0): con delta inicial (0,0) el encoding de Google es "??".
    expect(decodePolyline("??")).toEqual([[0, 0]]);
  });

  it("no lanza con entrada corrupta (garantía que se apoya weather-geo.ts)", () => {
    // `primerPuntoDeRuta` en weather-geo.ts envuelve esta llamada en
    // try/catch como cinturón y tirantes, pero el decodificador en sí mismo
    // ya es tolerante: nunca debe tumbar la captura de clima por una
    // polilínea rara.
    expect(() => decodePolyline("no es una polilínea válida !!")).not.toThrow();
  });
});
