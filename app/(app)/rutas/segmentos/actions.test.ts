import { beforeEach, describe, expect, it, vi } from "vitest";

const { insertarSegmentoDeActividad, insertarSegmentoDeRuta, archivar, buscarEnHistorico } = vi.hoisted(() => ({
  insertarSegmentoDeActividad: vi.fn<(s: unknown) => Promise<unknown>>(async () => ({ ok: true, datos: { id: "s-actividad" } })),
  insertarSegmentoDeRuta: vi.fn<(s: unknown) => Promise<unknown>>(async () => ({ ok: true, datos: { id: "s-ruta" } })),
  archivar: vi.fn<(...a: unknown[]) => Promise<unknown>>(async () => ({ ok: true, datos: undefined })),
  buscarEnHistorico: vi.fn<(...a: unknown[]) => Promise<unknown>>(async () => ({ ok: true, tanda: { miradas: 3, encontrados: 1, siguiente: null } })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "a1" })) }));
vi.mock("@/lib/segmentos/historico", () => ({ buscarEnHistorico }));
vi.mock("@/lib/segmentos/segmentos-escritura", () => ({
  insertarSegmentoDeActividad,
  insertarSegmentoDeRuta,
  archivarSegmento: archivar,
  renombrarSegmento: vi.fn(),
  borrarSegmento: vi.fn(),
}));

import { archivarSegmento, crearSegmento } from "./actions";

const RUTA = "00000000-0000-4000-8000-0000000000f1";
const trozo = { desdeM: 1000, hastaM: 2500, nombre: "  La rampa  " };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("crearSegmento", () => {
  it("de una actividad: corta de su traza, y luego busca en sus salidas", async () => {
    const r = await crearSegmento({ actividadId: "i123", ...trozo });
    expect(r).toEqual({ ok: true, datos: { id: "s-actividad", busqueda: { miradas: 3, encontrados: 1, siguiente: null } } });
    expect(insertarSegmentoDeActividad).toHaveBeenCalledWith({ athleteId: "a1", actividadId: "i123", desdeM: 1000, hastaM: 2500, nombre: "La rampa" });
    expect(insertarSegmentoDeRuta).not.toHaveBeenCalled();
    expect(buscarEnHistorico).toHaveBeenCalledWith({ athleteId: "a1" }, "s-actividad", null);
  });

  it("una subida propuesta que el atleta guarda viaja como tal", async () => {
    await crearSegmento({ actividadId: "i123", subidaDetectada: true, ...trozo });
    expect(insertarSegmentoDeActividad).toHaveBeenCalledWith(expect.objectContaining({ actividadId: "i123", subidaDetectada: true }));
  });

  it("de la salida de un fichero de TrainingPeaks (`tp-…`) también: es el id de la fuente de su traza", async () => {
    const TP = "tp-00000000-0000-4000-8000-000000000001";
    expect((await crearSegmento({ actividadId: TP, subidaDetectada: true, ...trozo })).ok).toBe(true);
    expect(insertarSegmentoDeActividad).toHaveBeenCalledWith(expect.objectContaining({ athleteId: "a1", actividadId: TP, subidaDetectada: true }));
  });

  it("de una ruta guardada: corta de sus puntos", async () => {
    const r = await crearSegmento({ rutaId: RUTA, ...trozo });
    expect(r.ok && r.datos.id).toBe("s-ruta");
    expect(insertarSegmentoDeRuta).toHaveBeenCalledWith({ athleteId: "a1", rutaId: RUTA, desdeM: 1000, hastaM: 2500, nombre: "La rampa" });
    expect(insertarSegmentoDeActividad).not.toHaveBeenCalled();
  });

  it("no acepta las dos cosas a la vez, ni ninguna, ni un id que no lo es, ni coordenadas", async () => {
    for (const mala of [
      { actividadId: "i123", rutaId: RUTA, ...trozo },
      { ...trozo },
      { actividadId: "tp-abc", ...trozo },
      { actividadId: "16034977123", ...trozo },
      { rutaId: "no-es-un-uuid", ...trozo },
      { rutaId: RUTA, subidaDetectada: true, ...trozo },
      { actividadId: "i123", ...trozo, puntos: "abc" },
      { actividadId: "i123", ...trozo, nombre: "  " },
    ]) {
      expect((await crearSegmento(mala)).ok).toBe(false);
    }
    expect(insertarSegmentoDeActividad).not.toHaveBeenCalled();
    expect(insertarSegmentoDeRuta).not.toHaveBeenCalled();
  });

  it("el final va después del inicio", async () => {
    expect(await crearSegmento({ actividadId: "i123", desdeM: 2000, hastaM: 2000, nombre: "x" })).toEqual({ ok: false, motivo: "El final tiene que ir después del inicio." });
  });

  it("si no se pudo crear, no se busca nada", async () => {
    insertarSegmentoDeRuta.mockResolvedValueOnce({ ok: false, motivo: "Esa ruta no tiene un recorrido del que sacar un segmento." });
    expect((await crearSegmento({ rutaId: RUTA, ...trozo })).ok).toBe(false);
    expect(buscarEnHistorico).not.toHaveBeenCalled();
  });
});

describe("archivarSegmento", () => {
  it("archiva o recupera el suyo; una entrada rara no llega a la base", async () => {
    expect(await archivarSegmento({ id: RUTA, archivar: true })).toEqual({ ok: true, datos: undefined });
    expect(archivar).toHaveBeenCalledWith("a1", RUTA, true);
    await archivarSegmento({ id: RUTA, archivar: false });
    expect(archivar).toHaveBeenLastCalledWith("a1", RUTA, false);
    expect((await archivarSegmento({ id: RUTA })).ok).toBe(false);
    expect((await archivarSegmento({ id: "x", archivar: true })).ok).toBe(false);
    expect(archivar).toHaveBeenCalledTimes(2);
  });
});
