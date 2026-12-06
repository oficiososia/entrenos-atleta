import { describe, expect, it } from "vitest";

import { gamaDeLaMarca, MG_MAX_CAFEINA_POR_TOMA, productosDeLaGama } from "./gama-de-la-marca";
import { validarProductosElegidos, type ProductoDeNutricion } from "./productos";

/*
 * «Cuádramelo con <marca>» se traduce a la MISMA lista de `{ ref }` que ya lee el
 * motor del entrenador: un gel verificado sin cafeína y, solo con permiso, uno con.
 */

let n = 0;
const p = (marca: string, cambios: Partial<ProductoDeNutricion>): ProductoDeNutricion => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  clave: `p-${n}`,
  marca,
  nombre: `Gel ${n}`,
  tipo: "gel",
  unidad_ml: 60,
  unidad_g: null,
  hidratos_g: 25,
  cafeina_mg: 0,
  sodio_mg: 50,
  sodio_origen: "etiqueta",
  verificado: true,
  discrepancia: null,
  fuente_url: "https://ejemplo.org",
  fuente_tipo: "fabricante",
  verificado_at: "2026-11-29",
  activo: true,
  ...cambios,
});

const A20 = p("226ERS", { hidratos_g: 20, nombre: "A" });
const A25 = p("226ERS", { hidratos_g: 25, nombre: "B" });
const A40 = p("226ERS", { hidratos_g: 40, nombre: "C" });
const SIN_VERIFICAR = p("226ERS", { hidratos_g: 22, verificado: false });
const CAFE = p("226ERS", { hidratos_g: 25, cafeina_mg: 100, nombre: "Cafe" });
const CAFE_DE_MAS = p("226ERS", { cafeina_mg: MG_MAX_CAFEINA_POR_TOMA + 1 });
const CAFE_FUERTE = p("226ERS", { hidratos_g: 50, cafeina_mg: 160 });
const BEBIDA = p("226ERS", { tipo: "bebida", hidratos_g: 60 });
const BARRITA = p("Enervit", { tipo: "barrita" });
const CATALOGO = [A40, A20, SIN_VERIFICAR, A25, CAFE_FUERTE, CAFE, CAFE_DE_MAS, BEBIDA, BARRITA];

describe("gamaDeLaMarca", () => {
  it("el gel sin cafeína de hidratos MEDIANOS y verificado; el con cafeína, el de MENOS cafeína y dentro del tope; nada de bebida", () => {
    const g = gamaDeLaMarca(CATALOGO, "226ERS")!;
    expect(g.sinCafeina.id).toBe(A25.id);
    expect(g.conCafeina?.id).toBe(CAFE.id);
  });

  it("sin un gel verificado sin cafeína, null (la opción no sale)", () => {
    expect(gamaDeLaMarca(CATALOGO, "Enervit")).toBeNull();
    expect(gamaDeLaMarca([SIN_VERIFICAR], "226ERS")).toBeNull();
  });

  it("con cafeína SOLO con «sí» y «ya la he probado»", () => {
    const g = gamaDeLaMarca(CATALOGO, "226ERS")!;
    expect(productosDeLaGama(g, { quiere: null, probada: null }).map((x) => x.id)).toEqual([A25.id]);
    expect(productosDeLaGama(g, { quiere: "si", probada: "no" }).map((x) => x.id)).toEqual([A25.id]);
    expect(productosDeLaGama(g, { quiere: "si", probada: "si" }).map((x) => x.id)).toEqual([A25.id, CAFE.id]);
  });

  it("lo que sale lo acepta la regla de la base (`validarProductosElegidos`): solo `{ ref }`", () => {
    const g = gamaDeLaMarca(CATALOGO, "226ERS")!;
    const lista = productosDeLaGama(g, { quiere: "si", probada: "si" }).map((x) => ({ ref: x.id }));
    expect(validarProductosElegidos(lista)).toEqual(lista);
  });
});
