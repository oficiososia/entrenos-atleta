import { describe, expect, it } from "vitest";

import { distanciaHaversineM } from "@/lib/geo";

import {
  buscarBucles,
  construirUrl,
  destino,
  ordenarBucles,
  parsearBucle,
  puntosDelBucle,
  BUCLE_MAX_M,
  enTandas,
  metrosPorPrincipal,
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

  it("da la vuelta a las coordenadas: GeoJSON es [lon,lat] y la app guarda [lat,lon]", () => {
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
    return { id, largoM: 8000, desnivelM, principalM: 0, rumbo: 0, desvioPct, coords: [] };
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
      return { id, largoM: 8000, desnivelM: 0, principalM: 0, rumbo, desvioPct: 2, coords: [] };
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
      return { id, largoM: 8000, desnivelM: 0, principalM: 0, rumbo, desvioPct, coords: [] };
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
      return { id, largoM: 8000, desnivelM: 0, principalM: 0, rumbo, desvioPct, coords: [] };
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
      return { id, largoM: 8000, desnivelM: 0, principalM: 0, rumbo, desvioPct, coords: [] };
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

describe("buscarBucles en bici", () => {
  function largo(m: number) {
    return { features: [{ properties: { "track-length": String(m), "filtered ascend": "0" } }] };
  }

  it("de dos en dos: nunca más de dos rutas pedidas a la vez", async () => {
    let enCurso = 0;
    let maximo = 0;
    await buscarBucles({
      origen: SOL,
      objetivoM: 80_000,
      perfil: "fastbike-lowtraffic",
      concurrencia: 2,
      consultar: async () => {
        enCurso++;
        maximo = Math.max(maximo, enCurso);
        await new Promise((r) => setTimeout(r, 5));
        enCurso--;
        return largo(80_000);
      },
    });
    expect(maximo).toBe(2);
  });

  it("el segundo intento corrige el rumbo que se va de largo y deja los buenos", async () => {
    const urls: string[] = [];
    const r = await buscarBucles({
      origen: SOL,
      objetivoM: 100_000,
      perfil: "fastbike-lowtraffic",
      rumbos: [0, 90],
      segundoIntento: true,
      consultar: async (url) => {
        urls.push(url);
        // El rumbo 0 sale +20 % la primera vez y bien la segunda; el 90, bien a la primera.
        const delNorte = urls.filter((u) => u === url).length === 1 && urls.length === 1;
        return largo(delNorte ? 120_000 : 101_000);
      },
    });
    if (r.estado !== "ok") throw new Error("esperaba ok");
    expect(urls).toHaveLength(3);
    expect(r.bucles.every((b) => Math.abs(b.desvioPct) <= 1)).toBe(true);
  });

  it("el segundo intento recupera un rumbo que falló", async () => {
    let n = 0;
    const r = await buscarBucles({
      origen: SOL,
      objetivoM: 100_000,
      perfil: "fastbike-lowtraffic",
      rumbos: [0],
      segundoIntento: true,
      consultar: async () => {
        if (++n === 1) throw new Error("operation killed by thread-priority-watchdog");
        return largo(99_000);
      },
    });
    expect(r.estado === "ok" && r.bucles).toHaveLength(1);
  });

  it("sin segundo intento (a pie), lo que falla se queda fuera, como siempre", async () => {
    let n = 0;
    const r = await buscarBucles({
      origen: SOL,
      objetivoM: 8000,
      perfil: "hiking-beta",
      consultar: async () => {
        if (++n === 1) throw new Error("caido");
        return largo(8000);
      },
    });
    expect(n).toBe(4);
    expect(r.estado === "ok" && r.bucles).toHaveLength(3);
  });
});

describe("el tope por disciplina", () => {
  it("60 km a pie y 200 en bici: ya no hay vueltas a un bucle corto", () => {
    expect(BUCLE_MAX_M.running).toBe(60_000);
    expect(BUCLE_MAX_M.riding).toBe(200_000);
  });
});

describe("metrosPorPrincipal", () => {
  const cabecera = ["Longitude", "Latitude", "Elevation", "Distance", "CostPerKm", "WayTags", "NodeTags"];
  const fila = (d: number, via: string) => ["-3703732", "40416678", "648", String(d), "1000", via, ""];

  it("suma la distancia de las filas por trunk y primary (y sus ramales)", () => {
    const m = [
      cabecera,
      fila(500, "highway=residential surface=asphalt"),
      fila(1200, "highway=primary ref=M-607 maxspeed=90"),
      fila(300, "highway=trunk_link"),
      fila(800, "highway=secondary"),
      fila(100, "reversedirection=yes highway=primary_link"),
    ];
    expect(metrosPorPrincipal(m)).toBe(1600);
  });

  it("la autovía también cuenta, aunque con perfil de bici no debería salir", () => {
    expect(metrosPorPrincipal([cabecera, fila(2000, "highway=motorway")])).toBe(2000);
  });

  it("no confunde «primary» dentro de otra etiqueta", () => {
    expect(metrosPorPrincipal([cabecera, fila(900, "highway=tertiary note=primaryschool")])).toBe(0);
    expect(metrosPorPrincipal([cabecera, fila(900, "highway=secondary was:highway=primary")])).toBe(0);
  });

  it("busca las columnas por su nombre, no por su posición", () => {
    const otraCabecera = ["WayTags", "Distance"];
    expect(metrosPorPrincipal([otraCabecera, ["highway=trunk", "750"]])).toBe(750);
  });

  it("sin tabla, o sin las columnas, es 0 y no rompe", () => {
    expect(metrosPorPrincipal(undefined)).toBe(0);
    expect(metrosPorPrincipal([])).toBe(0);
    expect(metrosPorPrincipal([["Longitude", "Latitude"], ["1", "2"]])).toBe(0);
  });

  it("parsearBucle lo lee de las propiedades", () => {
    const b = parsearBucle(
      {
        features: [
          {
            properties: {
              "track-length": "80000",
              "filtered ascend": "900",
              messages: [cabecera, fila(4000, "highway=primary"), fila(76000, "highway=tertiary")],
            },
          },
        ],
      },
      80_000,
      0,
    )!;
    expect(b.principalM).toBe(4000);
  });
});

describe("ordenarBucles y las carreteras principales", () => {
  function b(id: string, desvioPct: number, principalM: number, rumbo = 0): Bucle {
    return { id, largoM: 80_000, desnivelM: 0, principalM, rumbo, desvioPct, coords: [] };
  }

  it("a igualdad de ajuste, el que va menos por carretera principal", () => {
    expect(ordenarBucles([b("principal", 1, 9_000), b("tranquila", 2, 0)])[0].id).toBe("tranquila");
  });

  it("la carretera principal no gana a un ajuste peor: avisar y dejar elegir, no descartar", () => {
    const orden = ordenarBucles([b("lejos", 15, 0), b("justa", 0, 12_000)]);
    expect(orden.map((x) => x.id)).toEqual(["justa", "lejos"]);
  });

  it("300 m y 600 m de carretera principal son lo mismo: decide el viento", () => {
    const orden = ordenarBucles([b("favor", 1, 300, 180), b("cara", 1, 600, 0)], {
      velocidadKmh: 20,
      direccionGrados: 0,
    });
    expect(orden[0].id).toBe("cara");
  });
});

describe("enTandas", () => {
  it("devuelve en el orden de las tareas", async () => {
    const r = await enTandas([3, 1, 2].map((n) => () => new Promise<number>((ok) => setTimeout(() => ok(n), n))), 2);
    expect(r).toEqual([3, 1, 2]);
  });
});
