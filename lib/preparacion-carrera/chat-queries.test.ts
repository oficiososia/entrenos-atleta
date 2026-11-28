import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { datosDeMuestra } from "./chat-de-muestra";
import { cargarDatosDelChat } from "./chat-queries";
import { fotoDeLaCarrera } from "./modelo";

/** Un cliente que solo sabe devolver UNA fila de `informes_carrera` y apunta qué tablas se leen. */
function cliente(fila: Record<string, unknown> | null) {
  const tablas: string[] = [];
  const cadena: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "order", "limit"]) cadena[m] = () => cadena;
  cadena.maybeSingle = async () => ({ data: fila, error: null });
  return { tablas, c: { from: (t: string) => (tablas.push(t), cadena), rpc: vi.fn() } as never };
}

const muestra = datosDeMuestra();
const fila = (x: Record<string, unknown> = {}) => ({
  id: "i1",
  catalogo_id: "cat-1",
  estado: "listo",
  entradas: { respuestas: {}, carrera: fotoDeLaCarrera(muestra.carrera), entorno: { lugares: [{ nombre: "Hotel" }] } },
  cifras: muestra.cifras,
  secciones: [],
  ...x,
});

describe("cargarDatosDelChat — la fila ENTREGADA, por `datosDelChat` (MOTOR-UNICO §2.5 y §6)", () => {
  it("la carrera sale de la foto de la fila; la ficha viva del catálogo no se lee", async () => {
    const { c, tablas } = cliente(fila());
    const r = await cargarDatosDelChat(c, "i1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.datos.carrera.nombre).toBe(muestra.carrera.nombre);
    expect(r.datos.carrera.id).toBe("cat-1");
    expect(r.datos.entorno).toHaveLength(1);
    expect(r.datos.ocultas).toBeUndefined();
    expect(tablas).toEqual(["informes_carrera"]);
  });

  it("una sección oculta no llega: sus datos van vacíos y queda en `ocultas` («eso no lo tengo»)", async () => {
    const { c } = cliente(fila({ secciones: [{ clave: "entorno", titulo: "Alrededores", texto: "", fuentes: [], visible: false }] }));
    const r = await cargarDatosDelChat(c, "i1");
    expect(r.ok && r.datos.entorno).toEqual([]);
    expect(r.ok && r.datos.ocultas).toContain("entorno");
  });

  it("sigue exigiendo `estado = listo`; sin foto de la carrera, `sin_ficha`; ajeno, `no_es_tuyo`", async () => {
    expect(await cargarDatosDelChat(cliente(fila({ estado: "pendiente" })).c, "i1")).toEqual({ ok: false, motivo: "informe_no_listo" });
    expect(await cargarDatosDelChat(cliente(fila({ entradas: { respuestas: {} } })).c, "i1")).toEqual({ ok: false, motivo: "sin_ficha" });
    expect(await cargarDatosDelChat(cliente(null).c, "i1")).toEqual({ ok: false, motivo: "no_es_tuyo" });
  });
});
