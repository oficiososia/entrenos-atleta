import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { validarProductosElegidos, type ProductoDeNutricion } from "@/lib/preparacion-carrera/productos";

import { ElegirProductos, libreDelBorrador, type Borrador } from "./elegir-productos";

/*
 * El selector del atleta (NUTRICION-TOMAS §4): lo que acepta su borrador de
 * «uno que no está» es EXACTAMENTE lo que acepta `validarProductosElegidos`
 * (la regla del servidor y de la base), y el catálogo sale por marca con
 * «sin verificar» marcado.
 */

const b = (cambios: Partial<Borrador>): Borrador => ({ tipo: "gel", nombre: "", hidratos: "30", cafeina: "", sodio: "", sustituye: null, ...cambios });

describe("libreDelBorrador ↔ validarProductosElegidos", () => {
  it.each([
    [b({}), true],
    [b({ hidratos: "22,5" }), true],
    [b({ hidratos: "22,55" }), false],
    [b({ hidratos: "" }), false],
    [b({ hidratos: "151" }), false],
    [b({ hidratos: "0" }), true],
    [b({ cafeina: "100" }), true],
    [b({ cafeina: "401" }), false],
    [b({ cafeina: "2,5" }), false],
    [b({ sodio: "3000" }), true],
    [b({ sodio: "3001" }), false],
    [b({ nombre: "Mi isotónica (casera) 6%" }), true],
    [b({ nombre: "a".repeat(41) }), false],
    [b({ nombre: "yo@correo.es" }), false],
    [b({ nombre: "www.tienda.es" }), false],
    [b({ nombre: "https://x.es" }), false],
    [b({ nombre: "Juan 666 555 444" }), false],
    [b({ tipo: "gominola", nombre: "   " }), true],
  ])("%o → %s", (borrador, vale) => {
    const { libre, errores } = libreDelBorrador(borrador);
    expect(libre !== null, JSON.stringify(errores)).toBe(vale);
    if (libre) expect(validarProductosElegidos([{ libre }])).toEqual([{ libre }]);
  });
});

const producto = (n: number, marca: string, nombre: string, verificado: boolean): ProductoDeNutricion => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  clave: `p-${n}`,
  marca,
  nombre,
  tipo: "gel",
  unidad_ml: 60,
  unidad_g: null,
  hidratos_g: verificado ? 30 : null,
  cafeina_mg: 0,
  sodio_mg: 3,
  sodio_origen: "derivado_de_sal",
  verificado,
  discrepancia: null,
  fuente_url: "https://ejemplo.org",
  fuente_tipo: "fabricante",
  verificado_at: "2026-11-29",
  activo: true,
});

describe("ElegirProductos", () => {
  it("el catálogo por marca, «sin verificar» marcado, la cafeína y el campo oculto vacío", () => {
    const html = renderToStaticMarkup(<ElegirProductos catalogo={[producto(1, "Marca B", "Gel uno", true), producto(2, "Marca A", "Gel dos", false)]} />);
    expect(html.indexOf('label="Marca A"')).toBeLessThan(html.indexOf('label="Marca B"'));
    expect(html).toContain("Gel dos · 60 ml · sin verificar");
    expect(html).toContain("Gel uno · 60 ml · 30 g");
    expect(html).toContain('name="productos" value=""');
    expect(html).toContain('name="cafeina_quiere"');
    expect(html).not.toContain('name="cafeina_probada"');
    expect(html).toContain("Menores de 18, sin cafeína.");
    expect(html).toContain("Comprueba la etiqueta del tuyo y sus ingredientes");
  });

  it("sin catálogo (no se pudo leer): solo la entrada libre", () => {
    const html = renderToStaticMarkup(<ElegirProductos catalogo={null} />);
    expect(html).not.toContain("<select");
    expect(html).toContain("Uno que no está");
  });
});
