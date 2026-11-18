import { describe, expect, it } from "vitest";

import { enLineaRecta, largoEnRecta, nombreDePueblos, puntosDeBrouter, urlDePueblos, type PuebloDePaso } from "./pueblos";

const TRES_CANTOS: PuebloDePaso = { nombre: "Tres Cantos", lat: 40.6, lon: -3.71 };
const COLMENAR: PuebloDePaso = { nombre: "Colmenar Viejo", lat: 40.66, lon: -3.77 };
const SOTO: PuebloDePaso = { nombre: "Soto del Real", lat: 40.75, lon: -3.78 };

describe("urlDePueblos", () => {
  it("todos los pueblos en UNA petición, en orden, con el perfil de su deporte", () => {
    const bici = urlDePueblos([TRES_CANTOS, COLMENAR, SOTO], "bici");
    expect(bici).toContain("lonlats=-3.710000,40.600000|-3.770000,40.660000|-3.780000,40.750000");
    expect(bici).toContain("profile=fastbike-lowtraffic");
    expect(bici).toContain("format=geojson");
    expect(urlDePueblos([TRES_CANTOS, COLMENAR], "carrera")).toContain("profile=hiking-beta");
  });
});

describe("puntosDeBrouter", () => {
  it("lee los puntos con su altitud ([lon, lat, ele])", () => {
    const r = puntosDeBrouter({
      features: [
        {
          properties: { "track-length": "12345", "filtered ascend": "210" },
          geometry: { coordinates: [[-3.71, 40.6, 720], [-3.74, 40.63, 760], [-3.77, 40.66]] },
        },
      ],
    });
    expect(r).toEqual([
      { lat: 40.6, lon: -3.71, ele: 720 },
      { lat: 40.63, lon: -3.74, ele: 760 },
      { lat: 40.66, lon: -3.77, ele: null },
    ]);
  });

  it("sin ruta (o un solo punto), nada", () => {
    expect(puntosDeBrouter({})).toBeNull();
    expect(
      puntosDeBrouter({ features: [{ properties: { "track-length": "10" }, geometry: { coordinates: [[-3, 40, 1]] } }] }),
    ).toBeNull();
  });
});

describe("lo demás", () => {
  it("en línea recta: los pueblos tal cual, sin altitud", () => {
    expect(enLineaRecta([TRES_CANTOS, SOTO])).toEqual([
      { lat: 40.6, lon: -3.71, ele: null },
      { lat: 40.75, lon: -3.78, ele: null },
    ]);
  });

  it("el largo en recta suma de pueblo a pueblo", () => {
    expect(largoEnRecta([TRES_CANTOS, COLMENAR, SOTO])).toBeGreaterThan(18_000);
    expect(largoEnRecta([TRES_CANTOS, COLMENAR, SOTO])).toBeLessThan(20_000);
  });

  it("el nombre: los pueblos en orden, sin repetir la llegada de una vuelta", () => {
    expect(nombreDePueblos([TRES_CANTOS, COLMENAR, SOTO])).toBe("Tres Cantos · Colmenar Viejo · Soto del Real");
    expect(nombreDePueblos([TRES_CANTOS, SOTO, TRES_CANTOS])).toBe("Tres Cantos · Soto del Real");
  });
});
