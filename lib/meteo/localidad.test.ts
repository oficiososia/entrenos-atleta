import { describe, expect, it } from "vitest";

import { localidadGuardada, mapearGeocoding, lugarMasCercano, urlGeocoding } from "./localidad";

describe("localidadGuardada", () => {
  it("las tres columnas → la localidad", () => {
    expect(localidadGuardada({ weather_place_name: "Alcobendas", weather_lat: 40.55, weather_lon: "-3.64" })).toEqual({
      nombre: "Alcobendas",
      zona: null,
      lat: 40.55,
      lon: -3.64,
    });
  });
  it("sin la migración (columnas ausentes) o a medias → null", () => {
    expect(localidadGuardada({ first_name: "Carla" })).toBeNull();
    expect(localidadGuardada({ weather_place_name: "X", weather_lat: null, weather_lon: 1 })).toBeNull();
    expect(localidadGuardada(null)).toBeNull();
  });
});

describe("mapearGeocoding", () => {
  it("solo España, coordenadas a 2 decimales, con su provincia (forma real del 2026-10-31)", () => {
    const json = {
      results: [
        {
          name: "Alcobendas",
          latitude: 40.54746,
          longitude: -3.64197,
          country_code: "ES",
          admin1: "Comunidad Autónoma de Madrid",
          admin2: "Provincia de Madrid",
        },
        { name: "Alcobendas", latitude: 1, longitude: 1, country_code: "MX" },
      ],
    };
    expect(mapearGeocoding(json)).toEqual([{ nombre: "Alcobendas", zona: "Provincia de Madrid", lat: 40.55, lon: -3.64 }]);
  });
  it("sin `results` es «ninguna», no un fallo; otra forma sí lo es", () => {
    expect(mapearGeocoding({ generationtime_ms: 0.1 })).toEqual([]);
    expect(mapearGeocoding({ results: "x" })).toBeNull();
    expect(mapearGeocoding(null)).toBeNull();
  });
});

describe("urlGeocoding", () => {
  it("España y en castellano; con clave, el host de pago", () => {
    const u = new URL(urlGeocoding("Alcobendas", "k"));
    expect(u.host).toBe("customer-geocoding-api.open-meteo.com");
    expect(u.searchParams.get("countryCode")).toBe("ES");
    expect(u.searchParams.get("language")).toBe("es");
    expect(new URL(urlGeocoding("x", null)).host).toBe("geocoding-api.open-meteo.com");
  });
});

describe("lugarMasCercano", () => {
  it("el más cercano, en castellano si lo tiene (forma real de Overpass, 2026-10-31)", () => {
    const json = {
      elements: [
        { lat: 40.5473698, lon: -3.6260586, tags: { name: "San Sebastián de los Reyes", place: "city" } },
        { lat: 40.5400082, lon: -3.6358494, tags: { name: "Alcobendas", place: "city" } },
      ],
    };
    expect(lugarMasCercano(json, { lat: 40.55, lon: -3.64 })).toBe("Alcobendas");
    expect(
      lugarMasCercano({ elements: [{ lat: 39.4697, lon: -0.3763, tags: { name: "València", "name:es": "Valencia" } }] }, { lat: 39.47, lon: -0.38 }),
    ).toBe("Valencia");
  });
  it("sin elementos (o el `remark` de un espejo sin áreas) → null", () => {
    expect(lugarMasCercano({ elements: [], remark: "runtime error" }, { lat: 0, lon: 0 })).toBeNull();
    expect(lugarMasCercano(null, { lat: 0, lon: 0 })).toBeNull();
  });
});
