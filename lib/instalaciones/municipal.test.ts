import { describe, expect, it } from "vitest";

import { buscarFicha, enriquecer, parecidoNombre } from "./municipal";
import { mapearElemento } from "./overpass";
import { etiquetaVaso, type Instalacion } from "./tipos";

const LEIDO_EN = "2026-08-13T00:00:00.000Z";
const SOL = { lat: 40.4169, lon: -3.7035 };

/**
 * Objetos REALES de OpenStreetMap, con su id y su coordenada tal cual los
 * devolvió Overpass alrededor de Sol el 2026-08-13. Se cruzan contra el censo
 * real de Madrid, así que este fichero prueba la cadena entera —mapa, cruce y
 * parser— y no tres funciones sueltas contra datos de mentira.
 */
function osm(
  id: number,
  name: string,
  lat: number,
  lon: number,
  tags: Record<string, string> = {},
): Instalacion {
  return mapearElemento(
    { type: "way", id, center: { lat, lon }, tags: { leisure: "sports_centre", sport: "swimming", name, ...tags } },
    SOL,
    LEIDO_EN,
  )!;
}

const LA_CEBADA = osm(4346295, "Centro Deportivo Municipal La Cebada", 40.411022, -3.709062);
const CASA_DE_CAMPO = osm(176758011, "Polideportivo Municipal Casa de Campo", 40.415552, -3.734462);
const PENUELAS = osm(34026151, "Centro Deportivo Municipal Peñuelas", 40.399151, -3.704851);
const BAHIA = osm(4862006224, "Piscina Bahía Madrid", 40.396039, -3.699075);

describe("parecidoNombre", () => {
  it("ignora el relleno oficial: «Centro Deportivo Municipal» no distingue nada", () => {
    expect(
      parecidoNombre("Centro Deportivo Municipal Alcántara", "Polideportivo Alcántara"),
    ).toBe(1);
  });

  it("no confunde dos polideportivos distintos", () => {
    expect(
      parecidoNombre("Centro Deportivo Municipal Peñuelas", "Centro Deportivo Municipal La Cebada"),
    ).toBeLessThan(0.5);
  });
});

describe("buscarFicha — cruce contra el censo real", () => {
  it("encuentra La Cebada", () => {
    expect(buscarFicha(LA_CEBADA)?.centro.nombre).toContain("Cebada");
  });

  it("encuentra Casa de Campo pese a llamarse «Polideportivo» y no «Centro»", () => {
    expect(buscarFicha(CASA_DE_CAMPO)?.centro.nombre).toContain("Casa de Campo");
  });

  it("no le inventa ficha municipal a una piscina privada", () => {
    expect(buscarFicha(BAHIA)).toBeNull();
  });
});

describe("enriquecer — lo que ve el atleta", () => {
  it("La Cebada pasa de no saber nada a «25 m» y de pago", () => {
    expect(etiquetaVaso(LA_CEBADA)).toBeNull();
    expect(LA_CEBADA.acceso).toBe("desconocido");

    const rica = enriquecer(LA_CEBADA, LEIDO_EN);
    expect(etiquetaVaso(rica)).toBe("25 m");
    expect(rica.acceso).toBe("pago");
    expect(rica.horario).not.toBeNull();
    expect(rica.web).not.toBeNull();
  });

  it("Peñuelas cruza con el censo pero SIGUE sin vaso: su piscina es de recreo", () => {
    const rica = enriquecer(PENUELAS, LEIDO_EN);

    expect(rica.fuentes.some((f) => f.origen === "municipal")).toBe(true);
    expect(rica.horario).not.toBeNull();
    // Cruzar no es inventar: el censo dice «vaso de recreo y vaso infantil»,
    // así que no hay dónde nadar y la etiqueta tiene que quedarse vacía.
    expect(etiquetaVaso(rica)).toBeNull();
  });

  it("deja rastro de las dos fuentes para poder auditar el dato", () => {
    const rica = enriquecer(CASA_DE_CAMPO, LEIDO_EN);
    expect(rica.fuentes.map((f) => f.origen)).toEqual(["osm", "municipal"]);
    expect(rica.fuentes[1].ref).toMatch(/^madrid:200186:\d+$/);
  });

  it("una PISTA en un polideportivo con piscina no hereda los vasos", () => {
    // Bug real visto en pantalla: la pista del CDM Orcasitas salía anunciando
    // «50 m de vaso, al aire libre», porque el equipamiento del censo describe
    // el centro entero y el cruce por coordenada acierta para las dos.
    const pista: Instalacion = {
      ...LA_CEBADA,
      id: "osm:way/999",
      tipo: "pista-atletismo",
      vasos: [],
    };

    const rica = enriquecer(pista, LEIDO_EN);
    expect(rica.vasos).toEqual([]);
    // Pero el resto de la ficha sí es del centro y sí se hereda.
    expect(rica.horario).not.toBeNull();
    expect(rica.acceso).toBe("pago");
  });

  it("la privada se queda tal cual, sin campos inventados", () => {
    const rica = enriquecer(BAHIA, LEIDO_EN);
    expect(rica).toEqual(BAHIA);
  });
});
