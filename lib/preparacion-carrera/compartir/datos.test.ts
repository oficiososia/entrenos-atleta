import { describe, expect, it, vi } from "vitest";

import { datosParaCompartir } from "./datos";

const SECRETO = "s".repeat(24);
const HOY = "2026-12-04";

/** La fila mínima del catálogo que entiende `entradaDelCatalogoDeFila`. */
const FILA = {
  id: "c1",
  clave: "media-sevilla",
  edicion: 2027,
  nombre: "Medio Maratón de Sevilla",
  deporte: "run",
  distancia: "half_marathon",
  distancia_oficial: "Media maratón",
  fecha: "2027-01-24",
  fecha_estado: "confirmada_oficial",
  ciudad: "Sevilla",
  pais: "ES",
  recorrido: {},
  notas: [],
  extra: {},
  fuentes: {},
};

/** Un cliente de mentira: la RPC del formulario y la consulta del catálogo (encadenada, como PostgREST). */
function cliente({ nombre = "Borja Langarica Gines" as string | null, filas = [FILA] as unknown[] } = {}) {
  const rpc = vi.fn(async () => ({ data: nombre ? { nombre } : null, error: null }));
  const consulta = { select: () => consulta, eq: () => consulta, gte: () => consulta, order: () => consulta, limit: async () => ({ data: filas, error: null }) };
  const from = vi.fn(() => consulta);
  return { rpc, from };
}

describe("los datos de un enlace compartido: las lecturas de la página, sin consultas nuevas", () => {
  it("encendido y con la carrera: la carrera, su fecha y ciudad y el entrenador de la base", async () => {
    const c = cliente();
    const d = await datosParaCompartir(c, SECRETO, "borja", "media-sevilla", HOY);
    expect(d).toMatchObject({ clave: "media-sevilla", carrera: "Medio Maratón de Sevilla", distancia: "Media maratón", fecha: "2027-01-24", ciudad: "Sevilla", entrenador: "Borja Langarica Gines" });
    expect(c.rpc).toHaveBeenCalledWith("informe_publico_formulario", { p_secreto: SECRETO, p_entrenador: "borja" });
    expect(c.from).toHaveBeenCalledWith("carreras_catalogo");
  });

  it("la foto, la de la portada y con su crédito (Sevilla la tiene)", async () => {
    const d = await datosParaCompartir(cliente(), SECRETO, "borja", "media-sevilla", HOY);
    expect(d?.foto?.src).toMatch(/^https:\/\//);
    expect(d?.foto?.credito).toMatch(/^Foto: .+, .+/);
  });

  it("apagado o desconocido (la base no da nombre) → null (404)", async () => {
    expect(await datosParaCompartir(cliente({ nombre: null }), SECRETO, "borja", "media-sevilla", HOY)).toBeNull();
  });

  it("la carrera no está (o ya pasó) → null (404)", async () => {
    expect(await datosParaCompartir(cliente({ filas: [] }), SECRETO, "borja", "no-existe", HOY)).toBeNull();
  });

  it("una dirección o una clave sin forma ni preguntan", async () => {
    for (const [e, k] of [["BORJA", "media-sevilla"], ["borja", "media-sevilla.png"], ["b", "media-sevilla"], ["borja", "x"]] as const) {
      const c = cliente();
      expect(await datosParaCompartir(c, SECRETO, e, k, HOY), `${e}/${k}`).toBeNull();
      expect(c.rpc).not.toHaveBeenCalled();
      expect(c.from).not.toHaveBeenCalled();
    }
  });
});
