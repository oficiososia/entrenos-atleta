import { beforeEach, describe, expect, it, vi } from "vitest";

import { decodificarPolilinea } from "@/lib/actividades/traza";
import { filaDeLaTraza, trazaResumidaDeLaSerie } from "@/lib/actividades/traza-resumida";

import { baseDePrueba, type BaseDePrueba } from "./base-de-prueba";
import { camino, curva, salidaPor } from "./salida-inventada";

let base: BaseDePrueba;
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => base.cliente }));

import { codificarRuta } from "@/lib/rutas/forma-de-la-ruta";

import { aGrados } from "./salida-inventada";
import { archivarSegmento, borrarSegmento, insertarSegmentoDeActividad, insertarSegmentoDeRuta, renombrarSegmento } from "./segmentos-escritura";

const ATLETA = "00000000-0000-0000-0000-000000000021";
const SALIDA = [...camino([[-1500, -400], [0, 0]]), ...curva(0, 4000, (x) => 220 * Math.sin(x / 350))];
const TRAZA = trazaResumidaDeLaSerie(salidaPor(SALIDA, { altitud: (m) => 900 + m * 0.05 }))!;

const tablas = (tipo = "Ride", trainer = false) =>
  ({
    actividad_trazas: [filaDeLaTraza(TRAZA, "i100", ATLETA)],
    intervals_activities: [{ id: "i100", athlete_id: ATLETA, type: tipo, trainer }],
    segmentos: [],
  }) as never;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("insertarSegmentoDeActividad", () => {
  const nuevo = { athleteId: ATLETA, actividadId: "i100", desdeM: 2000, hastaM: 3500, nombre: "Cuesta de la presa" };

  it("corta la forma de la traza guardada entre las dos distancias, la mide y la guarda a nombre del atleta", async () => {
    base = baseDePrueba(tablas());
    const r = await insertarSegmentoDeActividad(nuevo);
    expect(r).toEqual({ ok: true, datos: { id: "nuevo-1" } });
    const fila = base.escrituras[0].valores!;
    expect(fila).toMatchObject({ athlete_id: ATLETA, nombre: "Cuesta de la presa", deporte: "bici", tipo: "subida", tolerancia_m: 25, origen: "actividad", origen_ref: "i100@2000" });
    expect(fila).not.toHaveProperty("coach_id");
    const puntos = decodificarPolilinea(fila.puntos as string);
    expect(puntos.length).toBeGreaterThan(10);
    expect(fila.alturas as number[]).toHaveLength(puntos.length);
    expect(fila.largo_m as number).toBeGreaterThan(1450);
    expect(fila.largo_m as number).toBeLessThan(1650);
    expect(fila.subida_m as number).toBeGreaterThan(60);
    expect(fila.pendiente_pct as number).toBeGreaterThan(4);
    expect(fila.min_lat as number).toBeLessThanOrEqual(fila.max_lat as number);
    expect(fila.min_lon as number).toBeLessThanOrEqual(fila.max_lon as number);
  });

  it("corriendo, el segmento es de carrera", async () => {
    base = baseDePrueba(tablas("TrailRun"));
    await insertarSegmentoDeActividad(nuevo);
    expect(base.escrituras[0].valores).toMatchObject({ deporte: "carrera" });
  });

  it("no se crea de una actividad ajena, sin traza, de rodillo o de otro deporte", async () => {
    base = baseDePrueba(tablas());
    expect((await insertarSegmentoDeActividad({ ...nuevo, athleteId: "otro" })).ok).toBe(false);
    expect((await insertarSegmentoDeActividad({ ...nuevo, actividadId: "i999" })).ok).toBe(false);
    base = baseDePrueba(tablas("Ride", true));
    expect((await insertarSegmentoDeActividad(nuevo)).ok).toBe(false);
    base = baseDePrueba(tablas("Hike"));
    expect(await insertarSegmentoDeActividad(nuevo)).toEqual({ ok: false, motivo: "Esa actividad no tiene un recorrido del que sacar un segmento." });
    expect(base.escrituras).toEqual([]);
  });

  it("demasiado corto no se guarda, y lo dice", async () => {
    base = baseDePrueba(tablas());
    expect(await insertarSegmentoDeActividad({ ...nuevo, desdeM: 2000, hastaM: 2120 })).toEqual({ ok: false, motivo: "Demasiado corto: como poco 200 m." });
    expect(base.escrituras).toEqual([]);
  });

  it("los errores de la base, dichos al atleta", async () => {
    base = baseDePrueba(tablas(), { errores: { segmentos: { code: "PGRST205", message: "no existe" } } });
    expect(await insertarSegmentoDeActividad(nuevo)).toEqual({ ok: false, motivo: "Aún no se pueden guardar segmentos." });
    base = baseDePrueba(tablas(), { errores: { segmentos: { code: "P0001", message: "Como mucho 100 segmentos" } } });
    expect(await insertarSegmentoDeActividad(nuevo)).toEqual({ ok: false, motivo: "Como mucho 100 segmentos. Borra uno para guardar otro." });
  });
});

describe("una subida detectada que el atleta guarda", () => {
  // 1 km al 2 %: por sus medidas no llega a «subida» (3 %), pero la app la detectó como tal (corriendo valen menos).
  const SUAVE = trazaResumidaDeLaSerie(salidaPor(camino([[0, 0], [3000, 0]]), { altitud: (m) => 900 + Math.max(0, Math.min(1000, m - 1000)) * 0.02 }))!;
  const tablasSuaves = () => ({ actividad_trazas: [filaDeLaTraza(SUAVE, "i200", ATLETA)], intervals_activities: [{ id: "i200", athlete_id: ATLETA, type: "Run", trainer: false }], segmentos: [] }) as never;
  const trozo = { athleteId: ATLETA, actividadId: "i200", desdeM: 1000, hastaM: 2000, nombre: "Subida de 1 km al 2 %" };

  it("nace como subida y dice de dónde salió; el mismo trozo marcado a mano, no", async () => {
    base = baseDePrueba(tablasSuaves());
    await insertarSegmentoDeActividad({ ...trozo, subidaDetectada: true });
    expect(base.escrituras[0].valores).toMatchObject({ tipo: "subida", origen: "subida_detectada", origen_ref: "i200@1000", deporte: "carrera" });
    base = baseDePrueba(tablasSuaves());
    await insertarSegmentoDeActividad(trozo);
    expect(base.escrituras[0].valores).toMatchObject({ tipo: "otro", origen: "actividad" });
  });
});

describe("insertarSegmentoDeRuta", () => {
  // Una ruta guardada de 4 km que sube un 5 % en su segunda mitad, con un punto cada 50 m.
  const PUNTOS = Array.from({ length: 81 }, (_, i) => {
    const [lat, lon] = aGrados([i * 50, 30 * Math.sin(i / 6)]);
    return { lat, lon, ele: 900 + Math.max(0, i * 50 - 2000) * 0.05 };
  });
  const { polilinea, alturas } = codificarRuta(PUNTOS);
  const ruta = (extra: Record<string, unknown> = {}) => ({ id: "r1", athlete_id: ATLETA, deporte: "bici", puntos: polilinea, alturas, en_linea_recta: false, ...extra });
  const nuevo = { athleteId: ATLETA, rutaId: "r1", desdeM: 2000, hastaM: 3500, nombre: "La rampa" };

  it("corta la forma de los puntos guardados de la ruta entre las dos distancias, con su deporte y su altitud", async () => {
    base = baseDePrueba({ athlete_routes: [ruta()], segmentos: [] });
    expect(await insertarSegmentoDeRuta(nuevo)).toEqual({ ok: true, datos: { id: "nuevo-1" } });
    const fila = base.escrituras[0].valores!;
    expect(fila).toMatchObject({ athlete_id: ATLETA, nombre: "La rampa", deporte: "bici", tipo: "subida", origen: "ruta", origen_ref: "r1" });
    expect(fila.largo_m as number).toBeGreaterThan(1450);
    expect(fila.largo_m as number).toBeLessThan(1560);
    expect(fila.pendiente_pct as number).toBeGreaterThan(4.5);
    expect(fila.alturas as number[]).toHaveLength(decodificarPolilinea(fila.puntos as string).length);
    // No se lee ninguna actividad: una ruta no tiene traza.
    expect(base.lecturas).toEqual(["athlete_routes"]);
  });

  it("una ruta sin altitud da un segmento llano, sin alturas", async () => {
    base = baseDePrueba({ athlete_routes: [ruta({ alturas: null, deporte: "carrera" })], segmentos: [] });
    await insertarSegmentoDeRuta(nuevo);
    expect(base.escrituras[0].valores).toMatchObject({ deporte: "carrera", tipo: "otro", alturas: null, subida_m: 0, pendiente_pct: 0 });
  });

  it("no se crea de una ruta ajena, que no existe o EN LÍNEA RECTA entre pueblos", async () => {
    base = baseDePrueba({ athlete_routes: [ruta()], segmentos: [] });
    expect((await insertarSegmentoDeRuta({ ...nuevo, athleteId: "otro" })).ok).toBe(false);
    expect((await insertarSegmentoDeRuta({ ...nuevo, rutaId: "r9" })).ok).toBe(false);
    base = baseDePrueba({ athlete_routes: [ruta({ en_linea_recta: true })], segmentos: [] });
    expect(await insertarSegmentoDeRuta(nuevo)).toEqual({ ok: false, motivo: "Esa ruta no tiene un recorrido del que sacar un segmento." });
    expect(base.escrituras).toEqual([]);
  });

  it("demasiado corto no se guarda", async () => {
    base = baseDePrueba({ athlete_routes: [ruta()], segmentos: [] });
    expect(await insertarSegmentoDeRuta({ ...nuevo, desdeM: 2000, hastaM: 2100 })).toEqual({ ok: false, motivo: "Demasiado corto: como poco 200 m." });
  });
});

describe("archivar y recuperar", () => {
  it("archivar pone la fecha; recuperar la quita y deja la búsqueda a medias (lo que pasó mientras tanto no se midió)", async () => {
    base = baseDePrueba({ segmentos: [{ id: "s1", athlete_id: ATLETA, nombre: "Viejo", archivado_at: null, buscado_at: "2026-11-01T00:00:00Z" }] });
    const ahora = new Date("2026-11-19T10:00:00Z");
    expect(await archivarSegmento(ATLETA, "s1", true, ahora)).toEqual({ ok: true, datos: undefined });
    expect(base.tablas.segmentos[0]).toMatchObject({ archivado_at: "2026-11-19T10:00:00.000Z", buscado_at: "2026-11-01T00:00:00Z" });
    expect(await archivarSegmento(ATLETA, "s1", false)).toEqual({ ok: true, datos: undefined });
    expect(base.tablas.segmentos[0]).toMatchObject({ archivado_at: null, buscado_at: null });
    // Ni la forma ni la tolerancia: la versión no cambia y los tiempos se quedan.
    for (const e of base.escrituras) expect(Object.keys(e.valores!).every((k) => k === "archivado_at" || k === "buscado_at")).toBe(true);
  });

  it("solo el suyo", async () => {
    base = baseDePrueba({ segmentos: [{ id: "s1", athlete_id: ATLETA, archivado_at: null }] });
    expect(await archivarSegmento("otro", "s1", true)).toEqual({ ok: false, motivo: "Ese segmento ya no está." });
    expect(base.tablas.segmentos[0].archivado_at).toBeNull();
  });
});

describe("renombrar y borrar", () => {
  it("solo el suyo; si no hay fila, no se da por hecho", async () => {
    base = baseDePrueba({ segmentos: [{ id: "s1", athlete_id: ATLETA, nombre: "Viejo" }] });
    expect(await renombrarSegmento(ATLETA, "s1", "Nuevo")).toEqual({ ok: true, datos: undefined });
    expect(base.tablas.segmentos[0].nombre).toBe("Nuevo");
    expect(await renombrarSegmento("otro", "s1", "Mío")).toEqual({ ok: false, motivo: "Ese segmento ya no está." });
    expect(await borrarSegmento("otro", "s1")).toEqual({ ok: false, motivo: "Ese segmento ya no está." });
    expect(await borrarSegmento(ATLETA, "s1")).toEqual({ ok: true, datos: undefined });
    expect(base.tablas.segmentos).toEqual([]);
  });
});
