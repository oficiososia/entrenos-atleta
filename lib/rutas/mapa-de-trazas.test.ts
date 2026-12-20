import { describe, expect, it } from "vitest";

import { codificarPolilinea, decodificarPolilinea, distanciaM, type Punto } from "@/lib/actividades/traza";
import type { CajaDelMapa } from "@/lib/mapa/geometria";

import {
  aligerar,
  desdeDelPeriodo,
  encuadreHabitual,
  entraEnElMapa,
  filtroDelMapa,
  lineasPorFuente,
  MAPA_DE_TRAZAS,
  opacidadDelCalor,
  salidasDelMapa,
} from "./mapa-de-trazas";

/** Una carretera con curvas: `n` puntos cada ~8 m. */
const carretera = (n: number, lat0 = 40.6, lng0 = -3.7): Punto[] =>
  Array.from({ length: n }, (_, i) => [lat0 + i * 0.00005 + 0.0004 * Math.sin(i / 25), lng0 + i * 0.00006] as Punto);

const actividad = (id: string, extra: Partial<Parameters<typeof salidasDelMapa>[0][number]> = {}) => ({
  id,
  intervals_id: id.startsWith("i") ? id : null,
  trainingpeaks_id: id.startsWith("tp-") ? id : null,
  sport_type: "Ride",
  start_date_local: "2026-10-18T09:00:00",
  ...extra,
});

describe("aligerar", () => {
  it("deja muchos menos puntos sin apartarse más de la tolerancia", () => {
    const puntos = carretera(2_000);
    const ligera = decodificarPolilinea(aligerar(codificarPolilinea(puntos))!);
    expect(ligera.length).toBeLessThan(puntos.length / 4);
    expect(ligera.length).toBeLessThanOrEqual(MAPA_DE_TRAZAS.puntosMaximos);
    expect(distanciaM(ligera[0], puntos[0])).toBeLessThan(2);
    expect(distanciaM(ligera.at(-1)!, puntos.at(-1)!)).toBeLessThan(2);
  });

  it("respeta el tope de puntos y dice que no a lo que no es una línea", () => {
    expect(decodificarPolilinea(aligerar(codificarPolilinea(carretera(5_000)), 0.01, 50)!).length).toBeLessThanOrEqual(50);
    expect(aligerar("")).toBeNull();
    expect(aligerar(codificarPolilinea([[40, -3]]))).toBeNull();
  });
});

describe("salidasDelMapa", () => {
  const linea = codificarPolilinea(carretera(300));
  const otra = codificarPolilinea(carretera(300, 41));

  it("cada actividad con línea sale una vez, con su deporte y su día, de la más antigua a la más reciente", () => {
    const salidas = salidasDelMapa(
      [
        actividad("i2", { sport_type: "Run", start_date_local: "2026-11-02T08:00:00" }),
        actividad("i1"),
        actividad("i3", { sport_type: "Hike", start_date_local: "2026-09-01T08:00:00" }),
        actividad("i4"), // sin traza
      ],
      new Map([
        ["i1", linea],
        ["i2", linea],
        ["i3", linea],
      ]),
    );
    expect(salidas.map((s) => [s.id, s.d, s.f])).toEqual([
      ["i3", "otro", "2026-09-01"],
      ["i1", "ciclismo", "2026-10-18"],
      ["i2", "carrera", "2026-11-02"],
    ]);
  });

  it("la misma sesión por las dos fuentes: manda la traza de intervals.icu; sin ella, la de TrainingPeaks", () => {
    const fundida = actividad("i1", { trainingpeaks_id: "tp-1" });
    const conLasDos = salidasDelMapa(
      [fundida],
      new Map([
        ["i1", linea],
        ["tp-1", otra],
      ]),
    );
    expect(decodificarPolilinea(conLasDos[0].p)[0][0]).toBeCloseTo(40.6, 3);
    const soloTp = salidasDelMapa([fundida], new Map([["tp-1", otra]]));
    expect(decodificarPolilinea(soloTp[0].p)[0][0]).toBeCloseTo(41, 3);
  });

  it("una salida de TrainingPeaks con su .FIT reimportado tiene DOS líneas guardadas y se pinta UNA: la traza resumida", () => {
    // La del detalle de su fichero (solo el dibujo) y la traza resumida, las dos con el id `tp-…`.
    const lineas = lineasPorFuente(
      [
        { actividad_id: "tp-1", polilinea: otra },
        { actividad_id: "tp-2", polilinea: otra },
        { actividad_id: "tp-3", polilinea: null },
      ],
      [
        { actividad_id: "tp-1", polilinea: linea },
        { actividad_id: "i9", polilinea: linea },
      ],
    );
    expect([...lineas.keys()].sort()).toEqual(["i9", "tp-1", "tp-2"]);
    expect(lineas.get("tp-1")).toBe(linea);
    // Tres sesiones: la reimportada, una de aguas abiertas que solo tiene la línea del detalle y una fundida con icu.
    const salidas = salidasDelMapa(
      [actividad("tp-1"), actividad("tp-2", { sport_type: "Swim" }), actividad("i9", { trainingpeaks_id: "tp-1", start_date_local: "2026-11-01T08:00:00" })],
      lineas,
    );
    expect(salidas).toHaveLength(3);
    expect(decodificarPolilinea(salidas.find((s) => s.id === "tp-1")!.p)[0][0]).toBeCloseTo(40.6, 3);
    expect(decodificarPolilinea(salidas.find((s) => s.id === "tp-2")!.p)[0][0]).toBeCloseTo(41, 3);
  });

  it("un mundo virtual no es un recorrido aunque tenga línea", () => {
    expect(salidasDelMapa([actividad("i1", { sport_type: "VirtualRide" })], new Map([["i1", linea]]))).toEqual([]);
  });
});

describe("encuadreHabitual", () => {
  const caja = (lng: number, lat: number): CajaDelMapa => [
    [lng - 0.05, lat - 0.05],
    [lng + 0.05, lat + 0.05],
  ];

  it("una salida lejos no aleja el mapa: se encuadran las de siempre", () => {
    const deSiempre = Array.from({ length: 19 }, (_, i) => caja(-3.7 + i * 0.005, 40.6 + i * 0.004));
    const lejos = caja(2.1, 41.4); // Barcelona
    const encuadre = encuadreHabitual([...deSiempre, lejos])!;
    // 18 de 20: fuera la de Barcelona y la más apartada de las de siempre.
    expect(encuadre[1][0]).toBeLessThan(-3.4);
    expect(encuadre[0][0]).toBeGreaterThan(-3.76);
    expect(encuadre[0][0]).toBeLessThan(-3.73);
  });

  it("con una sola, es la suya; sin ninguna, null", () => {
    expect(encuadreHabitual([caja(-3.7, 40.6)])).toEqual(caja(-3.7, 40.6));
    expect(encuadreHabitual([])).toBeNull();
  });
});

describe("los chips", () => {
  it("el periodo cuenta hacia atrás desde hoy; «todo» no corta", () => {
    expect(desdeDelPeriodo("2026-11-18", "3m")).toBe("2026-08-19");
    expect(desdeDelPeriodo("2026-11-18", "12m")).toBe("2025-11-18");
    expect(desdeDelPeriodo("2026-11-18", "todo")).toBeNull();
  });

  it("el filtro del mapa y la cuenta dicen lo mismo", () => {
    expect(filtroDelMapa(null, null)).toBeNull();
    expect(filtroDelMapa(["carrera", "otro"], null)).toEqual(["in", ["get", "d"], ["literal", ["carrera", "otro"]]]);
    expect(filtroDelMapa(["ciclismo"], "2026-08-19")).toEqual(["all", ["in", ["get", "d"], ["literal", ["ciclismo"]]], [">=", ["get", "f"], "2026-08-19"]]);
    // Con todos apagados no se ve ninguna (no «todas»).
    expect(filtroDelMapa([], null)).toEqual(["in", ["get", "d"], ["literal", []]]);
    const s = { d: "ciclismo" as const, f: "2026-08-19" };
    expect(entraEnElMapa(s, ["ciclismo"], "2026-08-19")).toBe(true);
    expect(entraEnElMapa(s, ["ciclismo"], "2026-08-20")).toBe(false);
    expect(entraEnElMapa(s, ["carrera", "otro"], null)).toBe(false);
    expect(entraEnElMapa(s, [], null)).toBe(false);
    expect(entraEnElMapa(s, null, null)).toBe(true);
  });

  it("cuantas más salidas, más fina la tinta", () => {
    expect(opacidadDelCalor(5)).toBeGreaterThan(opacidadDelCalor(100));
    expect(opacidadDelCalor(100)).toBeGreaterThan(opacidadDelCalor(300));
    expect(opacidadDelCalor(300)).toBeGreaterThan(opacidadDelCalor(2_000));
  });
});

describe("fechaCortaDelMapa", () => {
  it("día-mes-año corto, como la tabla de tiempos", async () => {
    const { fechaCortaDelMapa } = await import("./mapa-de-trazas");
    expect(fechaCortaDelMapa("2026-10-12")).toBe("12-oct-26");
    expect(fechaCortaDelMapa("2025-01-03")).toBe("3-ene-25");
    expect(fechaCortaDelMapa("raro")).toBe("raro");
  });
});
