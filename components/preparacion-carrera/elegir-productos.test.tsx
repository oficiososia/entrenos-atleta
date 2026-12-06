// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { validarProductosElegidos, type ProductoDeNutricion } from "@/lib/preparacion-carrera/productos";

import { ElegirDelCatalogo, ElegirProductos, libreDelBorrador, type Borrador } from "./elegir-productos";

/*
 * El selector del atleta (NUTRICION-TOMAS §4): lo que acepta su borrador de
 * «uno que no está» es EXACTAMENTE lo que acepta `validarProductosElegidos`
 * (la regla del servidor y de la base), y el catálogo sale por marca →
 * producto → sabor (el sabor solo si sus cifras cambian), con nuestro dibujo,
 * la búsqueda de atajo y el que no cuenta dicho en llano.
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

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const variante = (n: number, marca: string, prod: string, sabor: string | null, sabores: string[], cambios: Partial<ProductoDeNutricion> = {}): ProductoDeNutricion => ({
  ...producto(n, marca, `${prod} (${sabor ?? sabores.join(", ")})`, true),
  producto: prod,
  sabor,
  sabores,
  color: null,
  ...cambios,
});
const CATALOGO = [
  variante(10, "Crown Sport Nutrition", "Energy Gel", "naranja, limón", ["naranja", "limón"]),
  variante(11, "Crown Sport Nutrition", "Energy Gel", "cola", ["cola"], { cafeina_mg: 40 }),
  variante(12, "Victory Endurance", "Energy Up!", null, ["limón", "naranja", "sandía"]),
  producto(13, "HSN", "EvoEnergy Gel sin cafeína", false),
];
const pintar = (inicial?: { busca?: string; marca?: string; producto?: string }, elegidos: string[] = []) =>
  renderToStaticMarkup(<ElegirDelCatalogo catalogo={CATALOGO} elegidos={new Set(elegidos)} elegir={() => {}} inicial={inicial} />);

describe("ElegirDelCatalogo: marca → producto → sabor", () => {
  it("1 · las marcas, por orden, cada una con su dibujo y la marca en texto", () => {
    const html = pintar();
    expect(html).toContain('aria-label="Marcas"');
    expect(html.indexOf("Crown Sport Nutrition")).toBeLessThan(html.indexOf("HSN"));
    expect(html.indexOf("HSN")).toBeLessThan(html.indexOf("Victory Endurance"));
    expect(html.match(/data-dibujo="gel"/g)).toHaveLength(3);
    expect(html).toContain('placeholder="Buscar marca, producto o sabor"');
  });

  it("2 · los productos de la marca: con variantes de cifras distintas, «2 sabores»; sin ellas, sus cifras y sus sabores", () => {
    expect(pintar({ marca: "Crown Sport Nutrition" })).toContain("Gel · 2 sabores");
    const victory = pintar({ marca: "Victory Endurance" });
    expect(victory).toContain("30 g · sin cafeína · ≈ 3 mg sodio · sabores: limón, naranja, sandía");
    expect(victory).toContain("‹ Elegir otra marca");
  });

  it("3 · el sabor, solo cuando las cifras cambian: cada variante con su color y sus cifras", () => {
    const html = pintar({ marca: "Crown Sport Nutrition", producto: "Crown Sport Nutrition|Energy Gel|gel" });
    expect(html).toContain('aria-label="Sabores de Energy Gel"');
    expect(html).toContain("40 mg cafeína");
    expect(html).toContain('fill="#5b3a29"');
    expect(html).toContain('fill="#f28c28"');
    expect(html).toContain("‹ Crown Sport Nutrition");
  });

  it("la búsqueda: por sabor y marca; el que no cuenta, en llano (sin «sin verificar»: juicio 29-nov); lo ya elegido no sale", () => {
    expect(pintar({ busca: "cola crown" })).toContain("Crown Sport Nutrition · Energy Gel · cola");
    const sinCifras = pintar({ busca: "evoenergy" });
    expect(sinCifras).toContain("no tengo comprobada su dosis: cópiala del paquete para que cuente en tu plan");
    expect(sinCifras.toLowerCase()).not.toContain("sin verificar");
    expect(sinCifras).not.toContain("⚠");
    expect(pintar({ busca: "cola" }, [ID(11)])).toContain("Nada.");
  });
});

describe("ElegirProductos", () => {
  it("el catálogo por marca, la cafeína y el campo oculto vacío; sin <select>", () => {
    const html = renderToStaticMarkup(<ElegirProductos catalogo={CATALOGO} />);
    expect(html).toContain('aria-label="Marcas"');
    expect(html).not.toContain("<select");
    expect(html).toContain('name="productos" value=""');
    expect(html).toContain('name="cafeina_quiere"');
    expect(html).not.toContain('name="cafeina_probada"');
    expect(html).toContain("Menores de 18, sin cafeína.");
    expect(html).toContain("Comprueba la etiqueta del tuyo y sus ingredientes");
    expect(html).toContain("Uno que no está");
  });

  it("sin catálogo (no se pudo leer): solo la entrada libre", () => {
    const html = renderToStaticMarkup(<ElegirProductos catalogo={null} />);
    expect(html).not.toContain('aria-label="Marcas"');
    expect(html).toContain("Uno que no está");
  });
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** El selector de verdad (con su estado), eligiendo con toques: lo elegido sale de la lista como en el formulario. */
function montar() {
  const caja = document.createElement("div");
  document.body.appendChild(caja);
  const elegidos: string[] = [];
  function Con() {
    const [ids, setIds] = useState<string[]>([]);
    return (
      <ElegirDelCatalogo
        catalogo={CATALOGO}
        elegidos={new Set(ids)}
        elegir={(p) => {
          elegidos.push(p.id);
          setIds((x) => [...x, p.id.toLowerCase()]);
        }}
      />
    );
  }
  const raiz = createRoot(caja);
  act(() => raiz.render(<Con />));
  const boton = (texto: string) => [...caja.querySelectorAll("button")].find((x) => x.textContent?.includes(texto))!;
  const tocar = (texto: string) => act(() => boton(texto).click());
  const lista = (nombre: string) => caja.querySelector(`ul[aria-label="${nombre}"]`);
  return { elegidos, tocar, lista, boton, fin: () => act(() => raiz.unmount()) };
}

describe("tras elegir, se queda en la marca (30-nov)", () => {
  it("el segundo gel de la misma marca sin volver a abrirla; «‹ Elegir otra marca» vuelve a las marcas", () => {
    const m = montar();
    m.tocar("Crown Sport Nutrition");
    m.tocar("Energy Gel");
    m.tocar("cola");
    expect(m.elegidos).toEqual([ID(11)]);
    // Sigue en Crown: los productos de la marca, no las marcas.
    expect(m.lista("Productos de Crown Sport Nutrition")).not.toBeNull();
    expect(m.lista("Marcas")).toBeNull();
    m.tocar("Energy Gel");
    m.tocar("naranja, limón");
    expect(m.elegidos).toEqual([ID(11), ID(10)]);
    // De Crown ya no queda nada: a las marcas.
    expect(m.lista("Marcas")).not.toBeNull();
    m.tocar("Victory Endurance");
    m.tocar("‹ Elegir otra marca");
    expect(m.lista("Marcas")).not.toBeNull();
    m.fin();
  });
});

describe("«Me da igual: cuádramelo con productos de <marca>» (6-dic)", () => {
  const campo = (caja: HTMLElement) => (caja.querySelector('input[name="productos"]') as HTMLInputElement).value;
  it("dentro de la marca, la opción primero; al tocarla, el campo oculto lleva su gel sin cafeína, y el con cafeína solo con «sí» y probada", () => {
    const caja = document.createElement("div");
    document.body.appendChild(caja);
    const raiz = createRoot(caja);
    act(() => raiz.render(<ElegirProductos catalogo={CATALOGO} />));
    const tocar = (texto: string) => act(() => [...caja.querySelectorAll("button")].find((x) => x.textContent?.includes(texto))!.click());
    tocar("Crown Sport Nutrition");
    const lista = caja.querySelector('ul[aria-label="Productos de Crown Sport Nutrition"]')!;
    expect(lista.querySelector("li")?.textContent).toContain("Me da igual: cuádramelo con productos de Crown Sport Nutrition");
    tocar("Me da igual");
    expect(JSON.parse(campo(caja))).toEqual([{ ref: ID(10) }]);
    expect(caja.querySelector("[data-gama]")?.textContent).toContain("Productos de Crown Sport Nutrition: te los cuadro yo");
    const radio = (nombre: string) => act(() => (caja.querySelector(`input[name="${nombre}"][value="si"]`) as HTMLInputElement).click());
    radio("cafeina_quiere");
    expect(JSON.parse(campo(caja))).toEqual([{ ref: ID(10) }]);
    radio("cafeina_probada");
    expect(JSON.parse(campo(caja))).toEqual([{ ref: ID(10) }, { ref: ID(11) }]);
    // Quitarla vacía el campo.
    act(() => (caja.querySelector('[aria-label="Quitar los productos de Crown Sport Nutrition"]') as HTMLButtonElement).click());
    expect(campo(caja)).toBe("");
    act(() => raiz.unmount());
  });

  it("una marca sin gel verificado sin cafeína no la ofrece", () => {
    const html = renderToStaticMarkup(<ElegirDelCatalogo catalogo={CATALOGO} elegidos={new Set()} elegir={() => {}} cuadrar={() => {}} inicial={{ marca: "HSN" }} />);
    expect(html).not.toContain("Me da igual");
  });
});
