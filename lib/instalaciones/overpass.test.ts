import { describe, expect, it } from "vitest";

import { distanciaHaversineM } from "@/lib/geo";

import { construirConsulta, mapearElemento } from "./overpass";

const LEIDO_EN = "2026-08-13T00:00:00.000Z";
const SOL = { lat: 40.4169, lon: -3.7035 };

describe("distanciaHaversineM", () => {
  it("Puerta del Sol → Retiro son ~1,9 km", () => {
    const retiro = { lat: 40.4153, lon: -3.6844 };
    const d = distanciaHaversineM(SOL, retiro);
    expect(d).toBeGreaterThan(1_500);
    expect(d).toBeLessThan(2_200);
  });

  it("el mismo punto son 0 m", () => {
    expect(distanciaHaversineM(SOL, SOL)).toBe(0);
  });
});

describe("construirConsulta", () => {
  it("filtra las piscinas por acceso público — si no, salen 417.093 de chalet", () => {
    const q = construirConsulta(SOL.lat, SOL.lon, 3000, ["piscina"]);
    expect(q).toContain("leisure=swimming_pool");
    expect(q).toContain("access~");
    expect(q).toContain("sport~\"swimming\"");
  });

  it("pide `out center` para que los polígonos tengan coordenada", () => {
    expect(construirConsulta(SOL.lat, SOL.lon, 1000, ["gimnasio"])).toContain(
      "out center tags",
    );
  });

  it("redondea el centro a la rejilla: dos vecinos comparten caché", () => {
    // Ambos dentro de la casilla 40.417 / -3.704, que abarca ±0,0005°.
    const a = construirConsulta(40.41682, -3.70421, 3000, ["piscina"]);
    const b = construirConsulta(40.41735, -3.70382, 3000, ["piscina"]);

    expect(a).toBe(b);
    // Y la coordenada exacta NO viaja a Overpass.
    expect(a).not.toContain("40.41682");
    expect(a).toContain("40.417,-3.704");
  });

  it("ensancha el radio para compensar el desplazamiento de la rejilla", () => {
    expect(construirConsulta(40.4169, -3.7035, 5000, ["piscina"])).toContain("around:5160");
  });

  it("combina varios tipos en una sola consulta", () => {
    const q = construirConsulta(SOL.lat, SOL.lon, 1000, ["gimnasio", "piscina"]);
    expect(q).toContain("fitness_centre");
    expect(q).toContain("swimming_pool");
  });

  it("no pide pistas a Overpass: van empotradas en `pistas.ts`", () => {
    const q = construirConsulta(SOL.lat, SOL.lon, 1000, ["pista-atletismo"]);
    expect(q).not.toContain("leisure=track");
  });
});

describe("mapearElemento", () => {
  it("usa `center` cuando el objeto es un polígono, no un nodo", () => {
    const inst = mapearElemento(
      {
        type: "way",
        id: 42,
        center: { lat: 40.4179, lon: -3.7035 },
        tags: { leisure: "fitness_centre", name: "Gimnasio Centro" },
      },
      SOL,
      LEIDO_EN,
    );

    expect(inst).not.toBeNull();
    expect(inst!.id).toBe("osm:way/42");
    expect(inst!.tipo).toBe("gimnasio");
    expect(inst!.distanciaM).toBeGreaterThan(0);
  });

  it("descarta los estudios donde no se puede hacer fuerza", () => {
    const estudio = (sport: string) =>
      mapearElemento(
        { type: "node", id: 2, lat: 40.42, lon: -3.7, tags: { leisure: "fitness_centre", sport } },
        SOL,
        LEIDO_EN,
      );

    // Reales en 3 km alrededor de Sol el 2026-08-13.
    expect(estudio("yoga")).toBeNull();
    expect(estudio("pilates")).toBeNull();
    expect(estudio("safety_training")).toBeNull();
    // Un gimnasio con sala de yoga SÍ es un gimnasio.
    expect(estudio("fitness;yoga")).not.toBeNull();
    expect(estudio("")).not.toBeNull();
  });

  it("descarta lo que no encaja en ningún tipo en vez de colarlo", () => {
    expect(
      mapearElemento({ type: "node", id: 1, lat: 40, lon: -3, tags: { amenity: "cafe" } }, SOL, LEIDO_EN),
    ).toBeNull();
  });

  it("descarta el objeto sin coordenada en vez de ponerlo en el (0,0)", () => {
    expect(
      mapearElemento({ type: "relation", id: 7, tags: { leisure: "track", sport: "athletics" } }, SOL, LEIDO_EN),
    ).toBeNull();
  });

  it("aprovecha `length` de OSM cuando por una vez está", () => {
    const inst = mapearElemento(
      {
        type: "way",
        id: 9,
        center: { lat: 40.42, lon: -3.7 },
        tags: { leisure: "swimming_pool", access: "yes", length: "50", covered: "no" },
      },
      SOL,
      LEIDO_EN,
    );

    expect(inst!.vasos).toMatchObject([{ largoM: 50, uso: "nado", cubierto: false }]);
  });

  it("traduce fee/access al acceso del modelo", () => {
    const pista = (tags: Record<string, string>) =>
      mapearElemento(
        { type: "way", id: 3, center: { lat: 40.42, lon: -3.7 }, tags: { leisure: "track", sport: "athletics", ...tags } },
        SOL,
        LEIDO_EN,
      )!.acceso;

    expect(pista({ fee: "yes" })).toBe("pago");
    expect(pista({ fee: "no" })).toBe("libre");
    expect(pista({ access: "customers" })).toBe("socios");
    expect(pista({})).toBe("desconocido");
  });

  it("deja constancia de la fuente para poder volver al objeto original", () => {
    const inst = mapearElemento(
      { type: "node", id: 5, lat: 40.42, lon: -3.7, tags: { leisure: "fitness_centre" } },
      SOL,
      LEIDO_EN,
    );
    expect(inst!.fuentes).toEqual([{ origen: "osm", ref: "node/5", leidoEn: LEIDO_EN }]);
  });
});
