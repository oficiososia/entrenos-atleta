import { describe, expect, it } from "vitest";

import { distanciaHaversineM } from "@/lib/geo";

import { destino } from "./bucles";
import {
  buscarRutasAPuertos,
  consultaPuertosEnCarretera,
  elegirVariante,
  KM_RUTA_POR_KM_RECTO,
  parsearPuertos,
  puertoPorNombre,
  puertosAlcanzables,
  puntosAlPuerto,
  rutasQueCuadran,
  solapeDelTrazado,
  type Candidata,
  type Puerto,
  type RutaAlPuerto,
} from "./puertos";

const SOL = { lat: 40.4169, lon: -3.7035 };

function puerto(id: string, nombre: string, lat: number, lon: number, altitudM: number | null = 1500): Puerto {
  return { id, nombre, altitudM, punto: { lat, lon } };
}

const MORCUERA = puerto("1", "Puerto de la Morcuera", 40.828, -3.832, 1773);
const NAVACERRADA = puerto("2", "Puerto de Navacerrada", 40.789, -4.004, 1858);
const COTOS = puerto("3", "Puerto de Cotos", 40.823, -3.962, 1830);
const GALAPAGAR = puerto("4", "Puerto de Galapagar", 40.555, -3.962, 900);
const SAN_JUAN_LEJOS = puerto("5", "Puerto de San Juan", 40.4, -4.25, 747);
const SAN_JUAN_CERCA = puerto("6", "Puerto de San Juan", 40.381, -4.27, 716);

describe("consultaPuertosEnCarretera", () => {
  it("pide los puertos y se queda con los que son nodo de una carretera", () => {
    const q = consultaPuertosEnCarretera({ lat: 40.4, lon: -3.7 }, 90_000);
    expect(q).toContain('node(around:90000,40.4000,-3.7000)["mountain_pass"="yes"]->.p;');
    expect(q).toContain("way(bn.p)[highway~");
    // Carreteras sí, sendas y pistas no: a un collado de sendero no se sube en bici de carretera.
    expect(q).toMatch(/primary\|secondary\|tertiary\|unclassified\|residential/);
    expect(q).not.toMatch(/track|path|footway/);
    // La intersección: puertos que además son nodo de esas vías.
    expect(q).toContain("node.p.wn;");
  });
});

describe("parsearPuertos", () => {
  it("lee nombre, altitud y punto; sin nombre no es una propuesta", () => {
    const p = parsearPuertos({
      elements: [
        { type: "node", id: 11, lat: 40.828, lon: -3.832, tags: { name: "Puerto de la Morcuera", ele: "1773" } },
        { type: "node", id: 12, lat: 40.6, lon: -3.77, tags: { mountain_pass: "yes" } },
        { type: "node", id: 13, lat: 40.95, lon: -3.64, tags: { name: "El Portachuelo", ele: "1141.4" } },
        { type: "node", id: 14, lat: 40.56, lon: -4.2, tags: { name: "Collado de La Paradilla" } },
      ],
    });
    expect(p.map((x) => [x.nombre, x.altitudM])).toEqual([
      ["Puerto de la Morcuera", 1773],
      ["El Portachuelo", 1141],
      ["Collado de La Paradilla", null],
    ]);
    expect(p[0]).toMatchObject({ id: "11", punto: { lat: 40.828, lon: -3.832 } });
  });

  it("el mismo puerto dos veces (el nodo de la carretera y el del cartel) sale una", () => {
    const p = parsearPuertos({
      elements: [
        { type: "node", id: 1, lat: 40.828, lon: -3.832, tags: { name: "Puerto de la Morcuera" } },
        { type: "node", id: 2, lat: 40.8285, lon: -3.8325, tags: { name: "Puerto de la Morcuera" } },
        // Mismo nombre, otro sitio: son dos puertos distintos.
        { type: "node", id: 3, lat: 40.4, lon: -4.25, tags: { name: "Puerto de San Juan" } },
        { type: "node", id: 4, lat: 40.2, lon: -4.6, tags: { name: "Puerto de San Juan" } },
      ],
    });
    expect(p.map((x) => x.id)).toEqual(["1", "3", "4"]);
  });

  it("una respuesta vacía son cero puertos", () => {
    expect(parsearPuertos({})).toEqual([]);
  });
});

describe("puertosAlcanzables", () => {
  const todos = [MORCUERA, NAVACERRADA, COTOS, GALAPAGAR];

  it("80 km: los puertos a ~80/3,1 km en línea recta (Galapagar, a 27), no la sierra", () => {
    expect(puertosAlcanzables(SOL, todos, 80_000, 3).map((p) => p.id)).toEqual(["4"]);
  });

  it("150 km: los de la sierra, del que mejor cuadra al que menos", () => {
    const r = puertosAlcanzables(SOL, todos, 150_000, 3);
    const ideal = 150_000 / KM_RUTA_POR_KM_RECTO;
    const lejania = r.map((p) => Math.abs(distanciaHaversineM(SOL, p.punto) - ideal));
    expect([...lejania].sort((a, b) => a - b)).toEqual(lejania);
    expect(r.map((p) => p.id)).toContain("1");
  });

  it("dos puertos casi en el mismo sitio no son dos propuestas (Navacerrada y Cotos, a 4 km)", () => {
    const r = puertosAlcanzables(SOL, [NAVACERRADA, COTOS], 150_000, 3);
    expect(r).toHaveLength(1);
  });

  it("respeta el máximo", () => {
    expect(puertosAlcanzables(SOL, todos, 150_000, 1)).toHaveLength(1);
  });

  it("sin nada a esa distancia, ninguno: no se estira el margen", () => {
    expect(puertosAlcanzables(SOL, todos, 20_000, 3)).toEqual([]);
  });

  it("no propone puertos sin altitud ni por debajo de 800 m", () => {
    const { lat, lon } = GALAPAGAR.punto;
    const sinAltitud = puerto("5", "Portillo sin cota", lat, lon, null);
    const bajo = puerto("6", "Alto pequeño", lat, lon, 650);
    expect(puertosAlcanzables(SOL, [sinAltitud, bajo], 80_000, 3)).toEqual([]);
    expect(puertosAlcanzables(SOL, [GALAPAGAR, sinAltitud, bajo], 80_000, 3).map((p) => p.id)).toEqual(["4"]);
  });
});

describe("puertoPorNombre", () => {
  const todos = [MORCUERA, NAVACERRADA, COTOS, SAN_JUAN_LEJOS, SAN_JUAN_CERCA];

  it("sin tildes, sin mayúsculas y sin «puerto de la»", () => {
    expect(puertoPorNombre(SOL, todos, "Morcuera")?.id).toBe("1");
    expect(puertoPorNombre(SOL, todos, "la morcuera")?.id).toBe("1");
    expect(puertoPorNombre(SOL, todos, "puerto de navacerrada")?.id).toBe("2");
  });

  it("si casan varios, el más cercano", () => {
    const cerca = distanciaHaversineM(SOL, SAN_JUAN_LEJOS.punto) < distanciaHaversineM(SOL, SAN_JUAN_CERCA.punto)
      ? "5"
      : "6";
    expect(puertoPorNombre(SOL, todos, "San Juan")?.id).toBe(cerca);
  });

  it("lo que no está, o es demasiado corto para buscarlo, no se adivina", () => {
    expect(puertoPorNombre(SOL, todos, "Tourmalet")).toBeNull();
    expect(puertoPorNombre(SOL, todos, "de")).toBeNull();
  });
});

describe("puntosAlPuerto", () => {
  it("la salida va redondeada a la rejilla; el puerto, exacto", () => {
    const origen = { lat: 40.41712, lon: -3.70388 };
    const [salida, cima, , llegada] = puntosAlPuerto(origen, MORCUERA, "izquierda");
    expect(salida).not.toEqual(origen);
    expect(distanciaHaversineM(salida, origen)).toBeLessThan(60);
    expect(llegada).toEqual(salida);
    expect(cima).toEqual(MORCUERA.punto);
  });

  it("izquierda y derecha vuelven por lados opuestos de la recta", () => {
    const izq = puntosAlPuerto(SOL, MORCUERA, "izquierda")[2];
    const der = puntosAlPuerto(SOL, MORCUERA, "derecha")[2];
    // La Morcuera está al norte-noroeste: la izquierda queda al oeste y la derecha al este.
    expect(izq.lon).toBeLessThan(der.lon);
    const d = distanciaHaversineM(SOL, MORCUERA.punto);
    expect(distanciaHaversineM(izq, der)).toBeGreaterThan(d * 0.6);
  });

  it("la ida y vuelta es salida → puerto → salida", () => {
    const p = puntosAlPuerto(SOL, MORCUERA, "ida");
    expect(p).toHaveLength(3);
    expect(p[2]).toEqual(p[0]);
  });
});

/** Un trazado [lon, lat] de `a` a `b` con un punto cada ~`paso` metros. */
function linea(a: { lat: number; lon: number }, rumbo: number, metros: number, paso = 50): number[][] {
  const out: number[][] = [];
  for (let m = 0; m <= metros; m += paso) {
    const p = destino(a, rumbo, m);
    out.push([p.lon, p.lat]);
  }
  return out;
}

describe("solapeDelTrazado", () => {
  it("una ida y vuelta por la misma carretera se repite casi entera", () => {
    const ida = linea(SOL, 0, 20_000);
    const vuelta = [...ida].reverse();
    expect(solapeDelTrazado([...ida, ...vuelta])).toBeGreaterThan(0.9);
  });

  it("un triángulo no se repite", () => {
    const a = linea(SOL, 0, 10_000);
    const fin1 = destino(SOL, 0, 10_000);
    const b = linea(fin1, 120, 10_000);
    const fin2 = destino(fin1, 120, 10_000);
    const c = linea(fin2, 240, 10_000);
    expect(solapeDelTrazado([...a, ...b, ...c])).toBeLessThan(0.05);
  });

  it("subir por la misma y bajar a medias por otra: a medio camino", () => {
    const ida = linea(SOL, 0, 20_000);
    const cima = destino(SOL, 0, 20_000);
    const bajadaPorOtra = linea(cima, 135, 7_000);
    const codo = destino(cima, 135, 7_000);
    const vueltaPorLaMisma = linea(SOL, 0, 15_000).reverse();
    // El enlace del codo a la carretera de ida, en línea recta.
    const enlaceDestino = destino(SOL, 0, 15_000);
    const rumboEnlace = (Math.atan2(enlaceDestino.lon - codo.lon, enlaceDestino.lat - codo.lat) * 180) / Math.PI;
    const enlace = linea(codo, (rumboEnlace + 360) % 360, distanciaHaversineM(codo, enlaceDestino));
    const s = solapeDelTrazado([...ida, ...bajadaPorOtra, ...enlace, ...vueltaPorLaMisma]);
    expect(s).toBeGreaterThan(0.3);
    expect(s).toBeLessThan(0.8);
  });

  it("menos de dos puntos no se repite nada", () => {
    expect(solapeDelTrazado([])).toBe(0);
    expect(solapeDelTrazado([[-3.7, 40.4]])).toBe(0);
  });
});

describe("elegirVariante", () => {
  const c = (variante: Candidata["variante"], largoM: number, solape: number): Candidata => ({
    variante,
    solape,
    trazado: { largoM, desnivelM: 0, principalM: 0, coords: [] },
  });

  it("si las dos son circulares, la más cercana a lo pedido aunque se repita algo más", () => {
    expect(elegirVariante([c("izquierda", 150_000, 0.47), c("derecha", 199_000, 0)], 140_000)?.variante).toBe("izquierda");
  });

  it("sin distancia pedida, la más corta de las circulares", () => {
    expect(elegirVariante([c("izquierda", 150_000, 0.3), c("derecha", 142_000, 0.15)], null)?.variante).toBe("derecha");
  });

  it("si ninguna es circular, la que menos se repite", () => {
    expect(elegirVariante([c("izquierda", 120_000, 0.9), c("derecha", 130_000, 0.6)], null)?.variante).toBe("derecha");
  });

  it("sin candidatas, nada", () => {
    expect(elegirVariante([], null)).toBeNull();
  });
});

describe("rutasQueCuadran", () => {
  const ruta = (id: string, desvioPct: number | null): RutaAlPuerto => ({
    id,
    puerto: MORCUERA,
    largoM: 100_000,
    desnivelM: 0,
    principalM: 0,
    circular: true,
    solapePct: 0,
    desvioPct,
    coords: [],
  });

  it("fuera lo que se pasa o se queda más de un 35 %; sin distancia pedida, todo vale", () => {
    const r = rutasQueCuadran([ruta("a", 83), ruta("b", 32), ruta("c", -40), ruta("d", null)]);
    expect(r.map((x) => x.id)).toEqual(["b", "d"]);
  });
});

describe("buscarRutasAPuertos", () => {
  /** Responde con un trazado que es un triángulo (circular) o una ida y vuelta, según la variante. */
  function respuesta(coords: number[][], largoM: number, principalM = 0) {
    return {
      features: [
        {
          properties: {
            "track-length": String(largoM),
            "filtered ascend": "1800",
            messages: [
              ["Distance", "WayTags"],
              [String(principalM), "highway=primary"],
              [String(largoM - principalM), "highway=tertiary"],
            ],
          },
          geometry: { coordinates: coords },
        },
      ],
    };
  }
  const idaYVuelta = (() => {
    const ida = linea(SOL, 0, 20_000);
    return [...ida, ...[...ida].reverse()];
  })();
  const triangulo = (() => {
    const fin1 = destino(SOL, 0, 10_000);
    const fin2 = destino(fin1, 120, 10_000);
    return [...linea(SOL, 0, 10_000), ...linea(fin1, 120, 10_000), ...linea(fin2, 240, 10_000)];
  })();

  it("circular cuando una de las vueltas laterales no repite la ida", async () => {
    const urls: string[] = [];
    const r = await buscarRutasAPuertos({
      origen: SOL,
      puertos: [MORCUERA],
      objetivoM: 140_000,
      perfil: "fastbike-lowtraffic",
      consultar: async (url) => {
        urls.push(url);
        return respuesta(triangulo, 142_000, 1_400);
      },
    });
    if (r.estado !== "ok") throw new Error("esperaba ok");
    expect(urls).toHaveLength(2);
    expect(r.rutas[0]).toMatchObject({ circular: true, largoM: 142_000, principalM: 1_400, desvioPct: 1 });
    expect(r.rutas[0].puerto.nombre).toBe("Puerto de la Morcuera");
  });

  it("si las dos vueltas repiten la ida, pide la ida y vuelta pura y lo dice", async () => {
    const urls: string[] = [];
    const r = await buscarRutasAPuertos({
      origen: SOL,
      puertos: [MORCUERA],
      objetivoM: null,
      perfil: "fastbike-lowtraffic",
      consultar: async (url) => {
        urls.push(url);
        return respuesta(idaYVuelta, urls.length === 3 ? 123_000 : 150_000);
      },
    });
    if (r.estado !== "ok") throw new Error("esperaba ok");
    expect(urls).toHaveLength(3);
    // La tercera es salida → puerto → salida: tres puntos.
    expect(decodeURIComponent(urls[2].split("lonlats=")[1].split("&")[0]).split("|")).toHaveLength(3);
    expect(r.rutas[0]).toMatchObject({ circular: false, largoM: 123_000, desvioPct: null });
  });

  it("un puerto que falla no tumba los demás; si fallan todos, se dice", async () => {
    const r = await buscarRutasAPuertos({
      origen: SOL,
      puertos: [MORCUERA, GALAPAGAR],
      objetivoM: 100_000,
      perfil: "fastbike-lowtraffic",
      consultar: async (url) => {
        if (url.includes(MORCUERA.punto.lon.toFixed(6))) throw new Error("Please, retry later!");
        return respuesta(triangulo, 95_000);
      },
    });
    expect(r.estado === "ok" && r.rutas.map((x) => x.puerto.id)).toEqual(["4"]);

    const nada = await buscarRutasAPuertos({
      origen: SOL,
      puertos: [MORCUERA],
      objetivoM: 100_000,
      perfil: "fastbike-lowtraffic",
      consultar: async () => {
        throw new Error("caído");
      },
    });
    expect(nada.estado).toBe("error");
  });

  it("si la circular se pasa mucho de lo pedido, prueba un círculo más estrecho por el mismo lado", async () => {
    const urls: string[] = [];
    const r = await buscarRutasAPuertos({
      origen: SOL,
      puertos: [GALAPAGAR],
      objetivoM: 80_000,
      perfil: "fastbike-lowtraffic",
      consultar: async (url) => {
        urls.push(url);
        return respuesta(triangulo, urls.length <= 2 ? 107_000 : 86_000);
      },
    });
    expect(urls).toHaveLength(3);
    expect(r.estado === "ok" && r.rutas[0]).toMatchObject({ largoM: 86_000, circular: true, desvioPct: 8 });
  });

  it("ordena por ajuste y, a igualdad, por menos carretera principal", async () => {
    const r = await buscarRutasAPuertos({
      origen: SOL,
      puertos: [MORCUERA, GALAPAGAR],
      objetivoM: 100_000,
      perfil: "fastbike-lowtraffic",
      consultar: async (url) =>
        url.includes(MORCUERA.punto.lon.toFixed(6)) ? respuesta(triangulo, 101_000, 0) : respuesta(triangulo, 100_000, 8_000),
    });
    expect(r.estado === "ok" && r.rutas.map((x) => x.puerto.id)).toEqual(["1", "4"]);
  });
});
