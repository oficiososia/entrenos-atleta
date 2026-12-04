import { describe, expect, it } from "vitest";

import { COLOR_DEL_TRAZO, colorDelTrazo, trazoDelRecorrido } from "@/components/preparacion-carrera/grafica-del-ritmo";

import { capasDelMapaVivo } from "./mapa-vivo";
import type { PlanoParaPintar } from "./plano";

/*
 * EL MAPA INTERACTIVO DICE LO MISMO QUE EL PDF (4-dic, Sevilla: «la línea va toda en negro»): cada
 * trozo lleva su `tipo` y su `viento`, y el color sale de la MISMA regla (`colorDelTrazo`).
 */
const plano: Pick<PlanoParaPintar, "geo" | "vueltas" | "clave"> = {
  clave: "carrera",
  vueltas: 1,
  geo: { trazado: Array.from({ length: 41 }, (_, i) => [37.36 + i * 0.0006, -5.98] as [number, number]), distancia_km: 4, salida: null, meta: null, puestos: [] },
};
const vientos = ["lado", "cara", "favor", null] as const;
const tramos = vientos.map((v, i) => ({ desde_km: i, hasta_km: i + 1, tipo: "llano" as const, viento: v }));

describe("capasDelMapaVivo: los tramos con su viento", () => {
  it("en un llano con viento, cada trozo lleva su viento (flojo sin dato) y el color del PDF", () => {
    const capas = capasDelMapaVivo(plano, tramos)!;
    expect(capas.linea.features.map((f) => f.properties.viento)).toEqual(["lado", "cara", "favor", "flojo"]);
    expect(trazoDelRecorrido(tramos)).toBe("viento");
    expect(capas.linea.features.map((f) => COLOR_DEL_TRAZO.viento[f.properties.viento as "lado"])).toEqual(tramos.map((t) => colorDelTrazo(t, "viento")));
  });

  it("sin tramos, la línea entera, llana y floja (en tinta)", () => {
    const capas = capasDelMapaVivo(plano, [])!;
    expect(capas.linea.features).toHaveLength(1);
    expect(capas.linea.features[0]!.properties).toEqual({ i: -1, tipo: "llano", viento: "flojo" });
  });
});
