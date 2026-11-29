import { describe, expect, it, vi } from "vitest";

import { leerProductosParaElSelector } from "./productos-queries";

/*
 * El catálogo para los selectores de Nexo: sin `discrepancia` (solo la ve el
 * entrenador), solo lo activo, con las columnas de la variante y, si la base
 * aún no las tiene (42703, la 20261129160000 sin aplicar), otra vez sin ellas.
 */
const FILA = {
  id: "00000000-0000-4000-8000-000000000001",
  clave: "gel",
  marca: "Enervit",
  nombre: "Liquid Gel (naranja)",
  tipo: "gel",
  unidad_ml: 60,
  unidad_g: null,
  hidratos_g: "30",
  cafeina_mg: 0,
  sodio_mg: 3,
  sodio_origen: "derivado_de_sal",
  verificado: true,
  fuente_url: "https://www.enervit.com/x",
  fuente_tipo: "fabricante",
  verificado_at: "2026-11-29",
  activo: true,
};

function cliente(responder: (columnas: string) => { data: unknown; error: { code?: string; message: string } | null }) {
  const pedidas: string[] = [];
  const c = {
    from: () => {
      let columnas = "";
      const cadena: Record<string, unknown> = {};
      for (const m of ["eq", "order", "in", "limit"]) cadena[m] = () => cadena;
      cadena.select = (x: string) => {
        columnas = x;
        pedidas.push(x);
        return cadena;
      };
      cadena.then = (ok: (v: unknown) => unknown) => Promise.resolve(responder(columnas)).then(ok);
      return cadena;
    },
  };
  return { c: c as never, pedidas };
}

describe("leerProductosParaElSelector", () => {
  it("con las variantes y sin la discrepancia", async () => {
    const { c, pedidas } = cliente(() => ({ data: [{ ...FILA, producto: "Liquid Gel", sabor: null, sabores: ["naranja", "limón"], color: "#f28c28" }], error: null }));
    const r = await leerProductosParaElSelector(c);
    expect(r.ok && r.datos.map((p) => [p.producto, p.sabores, p.color, p.hidratos_g])).toEqual([["Liquid Gel", ["naranja", "limón"], "#f28c28", 30]]);
    expect(pedidas).toHaveLength(1);
    expect(pedidas[0]).toContain("sabores");
    expect(pedidas[0]).not.toContain("discrepancia");
  });

  it("sin la migración de las variantes (42703): repite sin ellas y el selector no se queda sin catálogo", async () => {
    const { c, pedidas } = cliente((columnas) =>
      columnas.includes("sabores") ? { data: null, error: { code: "42703", message: "column productos_nutricion.producto does not exist" } } : { data: [FILA], error: null },
    );
    const r = await leerProductosParaElSelector(c);
    expect(r.ok && r.datos.map((p) => [p.nombre, p.producto, p.sabores])).toEqual([["Liquid Gel (naranja)", null, []]]);
    expect(pedidas).toHaveLength(2);
    expect(pedidas[1]).not.toContain("discrepancia");
  });

  it("sin la tabla, «sin activar»", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { c } = cliente(() => ({ data: null, error: { code: "PGRST205", message: "Could not find the table" } }));
    expect(await leerProductosParaElSelector(c)).toEqual({ ok: false, sinActivar: true });
  });
});
