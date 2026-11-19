import { beforeEach, describe, expect, it, vi } from "vitest";

import { decodificarPolilinea } from "@/lib/actividades/traza";
import { filaDeLaTraza, trazaResumidaDeLaSerie } from "@/lib/actividades/traza-resumida";

import { baseDePrueba, type BaseDePrueba } from "./base-de-prueba";
import { camino, curva, salidaPor } from "./salida-inventada";

let base: BaseDePrueba;
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => base.cliente }));

import { borrarSegmento, insertarSegmentoDeActividad, renombrarSegmento } from "./segmentos-escritura";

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
    expect(fila).toMatchObject({ athlete_id: ATLETA, nombre: "Cuesta de la presa", deporte: "bici", tipo: "subida", tolerancia_m: 25, origen: "actividad", origen_ref: "i100" });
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
