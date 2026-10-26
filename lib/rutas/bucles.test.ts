import { describe, expect, it } from "vitest";

import { distanciaHaversineM } from "@/lib/geo";

import {
  buscarBucles,
  construirUrl,
  destino,
  ordenarBucles,
  parsearBucle,
  puntosDelBucle,
  vueltasPara,
  type Bucle,
} from "./bucles";

const SOL = { lat: 40.4169, lon: -3.7035 };

describe("destino", () => {
  it("mueve la distancia pedida", () => {
    const norte = destino(SOL, 0, 1000);
    expect(distanciaHaversineM(SOL, norte)).toBeGreaterThan(995);
    expect(distanciaHaversineM(SOL, norte)).toBeLessThan(1005);
  });

  it("el rumbo 0 sube en latitud y el 90 sube en longitud", () => {
    expect(destino(SOL, 0, 1000).lat).toBeGreaterThan(SOL.lat);
    expect(destino(SOL, 90, 1000).lon).toBeGreaterThan(SOL.lon);
  });
});

describe("puntosDelBucle", () => {
  it("son cinco: la salida, tres vértices y vuelta a la salida", () => {
    const p = puntosDelBucle(SOL, 8000, 0);
    expect(p).toHaveLength(5);
    // El primero y el último son el MISMO punto: eso es lo que lo cierra.
    expect(p[4]).toEqual(p[0]);
    // Y ese punto es la casilla del atleta, no su coordenada exacta.
    expect(distanciaHaversineM(SOL, p[0])).toBeLessThan(60);
  });

  it("los tres vértices están a la misma distancia de la salida", () => {
    const [salida, a, b, c] = puntosDelBucle(SOL, 8000, 0);
    const radios = [a, b, c].map((v) => distanciaHaversineM(salida, v));
    expect(Math.max(...radios) - Math.min(...radios)).toBeLessThan(10);
  });

  it("el radio descuenta el factor de rodeo: la cuerda es MENOR que el objetivo/5,196", () => {
    // Sin descontarlo, el bucle sale un 31% largo. Medido en Madrid.
    const [, v] = puntosDelBucle(SOL, 8000, 0);
    const radioIdeal = 8000 / (3 * Math.sqrt(3));
    expect(distanciaHaversineM(SOL, v)).toBeLessThan(radioIdeal);
  });

  it("la salida se redondea: a BRouter no le llega el portal de casa", () => {
    const exacto = { lat: 40.416912, lon: -3.703488 };
    const salida = puntosDelBucle(exacto, 8000, 0)[0];

    expect(salida.lat).not.toBe(exacto.lat);
    expect(salida.lon).not.toBe(exacto.lon);
    // Pero cerca: a 55 m se sale de la puerta y se coge el bucle sin enterarse.
    expect(distanciaHaversineM(exacto, salida)).toBeLessThan(60);
  });

  it("dos vecinos de la misma casilla comparten ruta —y caché", () => {
    const a = puntosDelBucle({ lat: 40.41682, lon: -3.70342 }, 8000, 0);
    const b = puntosDelBucle({ lat: 40.41695, lon: -3.70355 }, 8000, 0);
    expect(construirUrl(a, "hiking-beta")).toBe(construirUrl(b, "hiking-beta"));
  });

  it("un objetivo mayor da un triángulo mayor", () => {
    const corto = distanciaHaversineM(SOL, puntosDelBucle(SOL, 5000, 0)[1]);
    const largo = distanciaHaversineM(SOL, puntosDelBucle(SOL, 20000, 0)[1]);
    expect(largo).toBeGreaterThan(corto * 3);
  });
});

describe("construirUrl", () => {
  it("manda lon,lat —que es el orden de BRouter— y cierra el bucle", () => {
    const url = construirUrl(puntosDelBucle(SOL, 8000, 0), "hiking-beta");
    const lonlats = decodeURIComponent(url.split("lonlats=")[1].split("&")[0]).split("|");

    expect(lonlats).toHaveLength(5);
    expect(lonlats[0]).toBe(lonlats[4]);
    // Sol es 40.4169; la casilla de 0,0005° lo lleva a 40.4170.
    expect(lonlats[0]).toBe("-3.703500,40.417000");
  });
});

describe("parsearBucle", () => {
  /** Forma real de la respuesta de BRouter 1.7.9. */
  function respuesta(largo: string, ascenso: string, coords: number[][]) {
    return {
      features: [
        {
          properties: { "track-length": largo, "filtered ascend": ascenso },
          geometry: { coordinates: coords },
        },
      ],
    };
  }

  it("saca largo y desnivel de las propiedades", () => {
    const b = parsearBucle(respuesta("7906", "73", [[-3.7, 40.4]]), 8000, 0)!;
    expect(b.largoM).toBe(7906);
    expect(b.desnivelM).toBe(73);
  });

  it("calcula el desvío, negativo cuando se queda corto", () => {
    expect(parsearBucle(respuesta("7906", "0", []), 8000, 0)!.desvioPct).toBe(-1);
    expect(parsearBucle(respuesta("8800", "0", []), 8000, 0)!.desvioPct).toBe(10);
  });

  it("da la vuelta a las coordenadas: GeoJSON es [lon,lat] y Leaflet [lat,lon]", () => {
    const b = parsearBucle(respuesta("100", "0", [[-3.7035, 40.4169]]), 100, 0)!;
    expect(b.coords[0]).toEqual([40.4169, -3.7035]);
  });

  it("adelgaza el trazado pero conserva el último punto", () => {
    const muchos = Array.from({ length: 2000 }, (_, i) => [-3.7 + i / 100000, 40.4]);
    const b = parsearBucle(respuesta("9000", "0", muchos), 9000, 0)!;

    expect(b.coords.length).toBeLessThan(320);
    expect(b.coords.at(-1)).toEqual([40.4, muchos.at(-1)![0]]);
  });

  it("una respuesta sin track-length no es un bucle", () => {
    expect(parsearBucle({ features: [{ properties: {} }] }, 8000, 0)).toBeNull();
    expect(parsearBucle({}, 8000, 0)).toBeNull();
  });
});

describe("ordenarBucles", () => {
  function bucle(id: string, desvioPct: number, desnivelM: number): Bucle {
    return { id, largoM: 8000, desnivelM, rumbo: 0, desvioPct, coords: [] };
  }

  it("primero el que mejor se ajusta, da igual el signo del desvío", () => {
    const orden = ordenarBucles([bucle("a", 12, 0), bucle("b", -3, 0), bucle("c", 8, 0)]);
    expect(orden.map((b) => b.id)).toEqual(["b", "c", "a"]);
  });

  it("a igualdad de ajuste, el más llano", () => {
    const orden = ordenarBucles([bucle("cuestas", 2, 180), bucle("llano", 2, 40)]);
    expect(orden[0].id).toBe("llano");
  });

  it("sin viento, el orden es EXACTAMENTE el de siempre", () => {
    const bucles = [bucle("a", 12, 0), bucle("b", -3, 0), bucle("c", 8, 0)];
    expect(ordenarBucles(bucles, undefined)).toEqual(ordenarBucles(bucles));
  });

  it("con viento, desempata a igualdad de ajuste hacia el rumbo más de cara", () => {
    function bucleConRumbo(id: string, rumbo: number): Bucle {
      return { id, largoM: 8000, desnivelM: 0, rumbo, desvioPct: 2, coords: [] };
    }
    // Viento fuerte del norte: rumbo 0 (de cara) debe ganar a rumbo 180 (a favor).
    const orden = ordenarBucles(
      [bucleConRumbo("favor", 180), bucleConRumbo("cara", 0)],
      { velocidadKmh: 20, direccionGrados: 0 },
    );
    expect(orden[0].id).toBe("cara");
  });

  /**
   * Sin la banda de tolerancia este criterio estaría MUERTO: con `desvioPct`
   * redondeado a entero, un −1 % ganaría siempre a un −2 % y el viento no
   * llegaría a opinar nunca. Y 1 % en una tirada de 10 km son 100 metros.
   */
  it("un pelo de ajuste NO puede tapar al viento: −1 % y −2 % son lo mismo", () => {
    function b(id: string, desvioPct: number, rumbo: number): Bucle {
      return { id, largoM: 8000, desnivelM: 0, rumbo, desvioPct, coords: [] };
    }
    // "casi" mide un pelo mejor, pero sale a FAVOR (rumbo 180) con viento del
    // norte: volvería de cara y cansado. Gana el que sale de cara.
    const orden = ordenarBucles([b("casi", -1, 180), b("cara", -2, 0)], {
      velocidadKmh: 20,
      direccionGrados: 0,
    });
    expect(orden[0].id).toBe("cara");
  });

  it("la tolerancia es de doctrina: a 1 punto, el ajuste vuelve a mandar", () => {
    function b(id: string, desvioPct: number, rumbo: number): Bucle {
      return { id, largoM: 8000, desnivelM: 0, rumbo, desvioPct, coords: [] };
    }
    const orden = ordenarBucles(
      [b("casi", -1, 180), b("cara", -2, 0)],
      { velocidadKmh: 20, direccionGrados: 0 },
      1,
    );
    expect(orden[0].id).toBe("casi");
  });

  it("el viento NUNCA gana a un mejor ajuste de distancia", () => {
    function bucleConRumbo(id: string, desvioPct: number, rumbo: number): Bucle {
      return { id, largoM: 8000, desnivelM: 0, rumbo, desvioPct, coords: [] };
    }
    // "peorAjuste" sale de cara (rumbo 0) pero mide fatal; "mejorAjuste" mide
    // bien pero sale a favor (rumbo 180). El ajuste manda igualmente.
    const orden = ordenarBucles(
      [bucleConRumbo("peorAjuste", 20, 0), bucleConRumbo("mejorAjuste", 1, 180)],
      { velocidadKmh: 20, direccionGrados: 0 },
    );
    expect(orden[0].id).toBe("mejorAjuste");
  });
});

describe("buscarBucles", () => {
  const ok = { features: [{ properties: { "track-length": "8000", "filtered ascend": "50" } }] };

  it("prueba varios rumbos y devuelve uno por cada uno", async () => {
    const urls: string[] = [];
    const r = await buscarBucles({
      origen: SOL,
      objetivoM: 8000,
      perfil: "hiking-beta",
      consultar: async (url) => {
        urls.push(url);
        return ok;
      },
    });

    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.bucles).toHaveLength(4);
    // Cuatro rumbos distintos, cuatro URLs distintas: nada se pide dos veces.
    expect(new Set(urls).size).toBe(4);
  });

  it("un rumbo que falla no tumba la búsqueda", async () => {
    let n = 0;
    const r = await buscarBucles({
      origen: SOL,
      objetivoM: 8000,
      perfil: "hiking-beta",
      consultar: async () => {
        if (++n <= 2) throw new Error("timeout");
        return ok;
      },
    });

    if (r.estado !== "ok") throw new Error("esperaba ok");
    // Fallan 2 de los 4 rumbos y quedan 2 rutas: con eso el atleta sale igual.
    expect(r.bucles).toHaveLength(2);
  });

  it("si fallan TODOS sí se avisa, en vez de devolver lista vacía", async () => {
    const r = await buscarBucles({
      origen: SOL,
      objetivoM: 8000,
      perfil: "hiking-beta",
      consultar: async () => {
        throw new Error("caido");
      },
    });

    expect(r.estado).toBe("error");
  });
});

describe("vueltasPara", () => {
  it("hasta 60 km, una vuelta a la distancia pedida", () => {
    expect(vueltasPara(12_000)).toEqual({ vueltas: 1, bucleM: 12_000 });
    expect(vueltasPara(60_000)).toEqual({ vueltas: 1, bucleM: 60_000 });
  });

  it("más largo, en vueltas iguales que no pasan de 60 km", () => {
    expect(vueltasPara(80_000)).toEqual({ vueltas: 2, bucleM: 40_000 });
    expect(vueltasPara(150_000)).toEqual({ vueltas: 3, bucleM: 50_000 });
  });
});
