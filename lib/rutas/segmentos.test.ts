import { describe, expect, it } from "vitest";

import type { Exigencia } from "./exigencia";
import {
  buscarTramos,
  construirRutaExplore,
  evaluarTramo,
  ordenarTramos,
  type SegmentoStrava,
} from "./segmentos";

const SOL = { lat: 40.4169, lon: -3.7035 };

/** 6×3' en Z4 → 783 m llanos. La exigencia que sale de la sesión real. */
const SEIS_POR_TRES: Exigencia = {
  etiqueta: "6×3' en Z4",
  zona: "Z4",
  repeticiones: 6,
  largoM: 783,
  pendiente: { min: -2, max: 2 },
  origen: "tiempo",
};

/**
 * Segmentos REALES devueltos por `segments/explore` alrededor de Sol el
 * 2026-08-13, con su distancia y pendiente tal cual las dio la API.
 */
function seg(
  id: number,
  name: string,
  distance: number,
  avg_grade: number,
  latlng: [number, number] = [40.42, -3.71],
): SegmentoStrava {
  return {
    id,
    name,
    distance,
    avg_grade,
    elev_difference: 0,
    climb_category: 0,
    start_latlng: latlng,
  };
}

const CARRIL_BICI = seg(1, "Carril bici de Puente A6 a Puente CDC", 3006, 0);
const LAGO = seg(2, "LAGO-ROTONDA ZARZON", 2127, 1.2);
const YAPE = seg(3, "Yape rio", 1360, 0.5);
const TELEFERICO = seg(4, "Teleférico_hormigón", 419, 8.2);
const REPECHO = seg(5, "% REPECHO DE LA FUENTE DEL TRIANGULO. %", 314, 0.3);
const BAJADA = seg(6, "Bajada_Garabitas", 2097, -2.1);

describe("evaluarTramo", () => {
  it("un carril bici de 3 km al 0% sirve para 6×3' en llano", () => {
    const t = evaluarTramo(CARRIL_BICI, SEIS_POR_TRES, SOL);
    expect(t.sirve).toBe(true);
    expect(t.motivo).toBeNull();
    expect(t.largoM).toBe(3006);
  });

  it("un tramo más largo de lo pedido vale: se recorre la parte que haga falta", () => {
    // Los tres son reales y los tres pasan de 783 m con pendiente casi nula.
    expect(evaluarTramo(LAGO, SEIS_POR_TRES, SOL).sirve).toBe(true);
    expect(evaluarTramo(YAPE, SEIS_POR_TRES, SOL).sirve).toBe(true);
  });

  it("uno corto NO vale, y dice cuánto le falta", () => {
    // Partir la serie al llegar al final del tramo es justo lo que se evita.
    const t = evaluarTramo(REPECHO, SEIS_POR_TRES, SOL);
    expect(t.sirve).toBe(false);
    expect(t.motivo).toBe("Se queda corto: faltan 469 m");
  });

  it("el largo se mira ANTES que la pendiente", () => {
    // El Teleférico sube al 8,2% Y mide 419 m: falla por las dos cosas. Se
    // avisa del largo, que es lo que el atleta juzga de un vistazo.
    const t = evaluarTramo(TELEFERICO, SEIS_POR_TRES, SOL);
    expect(t.sirve).toBe(false);
    expect(t.motivo).toBe("Se queda corto: faltan 364 m");
  });

  it("la bajada del 2,1% se sale de la ventana por poco, y se dice", () => {
    const t = evaluarTramo(BAJADA, SEIS_POR_TRES, SOL);
    expect(t.sirve).toBe(false);
    expect(t.motivo).toBe("Baja al -2.1%");
  });

  it("con exigencia de cuesta, el que sube SÍ vale y el llano no", () => {
    const cuesta: Exigencia = {
      ...SEIS_POR_TRES,
      etiqueta: "6×1' en cuesta",
      largoM: 300,
      pendiente: { min: 3, max: 12 },
    };

    expect(evaluarTramo(TELEFERICO, cuesta, SOL).sirve).toBe(true);
    expect(evaluarTramo(CARRIL_BICI, cuesta, SOL).motivo).toBe("Baja al 0%");
  });
});

describe("ordenarTramos", () => {
  it("los que sirven primero y, dentro, el más cercano", () => {
    const lejos = evaluarTramo(
      seg(10, "sirve lejos", 2000, 0, [40.46, -3.75]),
      SEIS_POR_TRES,
      SOL,
    );
    const cerca = evaluarTramo(
      seg(11, "sirve cerca", 2000, 0, [40.418, -3.705]),
      SEIS_POR_TRES,
      SOL,
    );
    const noSirve = evaluarTramo(
      seg(12, "no sirve pero pegado", 200, 0, [40.417, -3.7036]),
      SEIS_POR_TRES,
      SOL,
    );

    expect(ordenarTramos([noSirve, lejos, cerca]).map((t) => t.id)).toEqual([11, 10, 12]);
  });

  it("los que no sirven NO se tiran: se enseñan con su motivo", () => {
    // Una lista vacía no distingue «no hay nada» de «no he buscado bien».
    const t = ordenarTramos([evaluarTramo(REPECHO, SEIS_POR_TRES, SOL)]);
    expect(t).toHaveLength(1);
    expect(t[0].motivo).not.toBeNull();
  });
});

describe("construirRutaExplore", () => {
  it("la caja se ensancha en longitud según la latitud", () => {
    const ruta = construirRutaExplore(SOL, 5000, "running");
    const bounds = new URLSearchParams(ruta.split("?")[1]).get("bounds")!.split(",").map(Number);

    // En Madrid un grado de longitud son ~85 km, no 111: la caja tiene que ser
    // más ancha en grados de lo que es en latitud, o se queda estrecha.
    const anchoLat = bounds[2] - bounds[0];
    const anchoLon = bounds[3] - bounds[1];
    expect(anchoLon).toBeGreaterThan(anchoLat);
  });

  it("pasa el tipo de actividad", () => {
    expect(construirRutaExplore(SOL, 5000, "riding")).toContain("activity_type=riding");
  });
});

describe("buscarTramos", () => {
  it("marca el tope cuando Strava devuelve sus 10", async () => {
    const diez = Array.from({ length: 10 }, (_, i) => seg(i, `s${i}`, 2000, 0));
    const r = await buscarTramos({
      centro: SOL,
      radioM: 5000,
      tipo: "running",
      exigencia: SEIS_POR_TRES,
      consultar: async () => ({ segments: diez }),
    });

    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.tope).toBe(true);
    expect(r.tramos).toHaveLength(10);
  });

  it("el fallo se propaga con motivo, NO como lista vacía", async () => {
    const r = await buscarTramos({
      centro: SOL,
      radioM: 5000,
      tipo: "running",
      exigencia: SEIS_POR_TRES,
      consultar: async () => {
        throw new Error("strava 500");
      },
    });

    expect(r.estado).toBe("error");
    if (r.estado !== "error") return;
    expect(r.motivo).toContain("No se ha podido");
  });

  it("un 401 se traduce a «vuelve a vincular Strava», que es accionable", async () => {
    const r = await buscarTramos({
      centro: SOL,
      radioM: 5000,
      tipo: "running",
      exigencia: SEIS_POR_TRES,
      consultar: async () => {
        throw new Error("strava 401 unauthorized");
      },
    });

    if (r.estado !== "error") throw new Error("esperaba error");
    expect(r.motivo).toContain("Strava");
    expect(r.motivo).toContain("Ajustes");
  });
});
