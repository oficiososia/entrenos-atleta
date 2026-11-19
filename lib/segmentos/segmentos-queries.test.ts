import { beforeEach, describe, expect, it, vi } from "vitest";

import { filaDeLaTraza, trazaResumidaDeLaSerie } from "@/lib/actividades/traza-resumida";
import { codificarRuta } from "@/lib/rutas/forma-de-la-ruta";

import { baseDePrueba, type BaseDePrueba } from "./base-de-prueba";
import { instanteALaDistancia } from "./medidas";
import { aGrados, camino, salidaPor } from "./salida-inventada";

let base: BaseDePrueba;
vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), cache: <T,>(f: T) => f }));
vi.mock("@/lib/auth", () => ({ currentAthleteIdOrNull: async () => ATLETA }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => base.cliente }));

import { leerOrigenDeRuta, leerSegmentosDeLaActividad } from "./segmentos-queries";

const ATLETA = "00000000-0000-0000-0000-000000000021";

// Una salida de 6 km: 2 km llanos, una cuesta de 1,8 km al 6,5 % y llano.
const TRAZA = trazaResumidaDeLaSerie(
  salidaPor(camino([[0, 0], [6000, 0]]), { velocidad: () => 5, altitud: (m) => 900 + Math.max(0, Math.min(1800, m - 2000)) * 0.065 }),
)!;
const T0 = instanteALaDistancia(TRAZA, 2000, "sale").t_s;
const T1 = instanteALaDistancia(TRAZA, 3800, "llega").t_s;

const paso = (extra: Record<string, unknown>) => ({
  id: "p1",
  segmento_id: "s1",
  athlete_id: ATLETA,
  actividad_id: "i100",
  indice: 1,
  inicio_at: "2026-10-12T08:10:00Z",
  t_inicio_s: T0,
  duracion_s: T1 - T0,
  pausa_s: 0,
  distancia_m: 1800,
  potencia_w: 250,
  np_w: null,
  fc_media: 150,
  cadencia: 85,
  velocidad_ms: 5,
  vam_mh: 1200,
  calidad: "ok",
  ...extra,
});

const tablas = (pasos: Array<Record<string, unknown>> = [], segmentos: Array<Record<string, unknown>> = []): Record<string, Array<Record<string, unknown>>> => ({
  actividad_trazas: [{ ...filaDeLaTraza(TRAZA, "i100", ATLETA) }],
  segmento_pasos: pasos,
  segmentos,
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("leerSegmentosDeLaActividad", () => {
  it("de una actividad de la que no se crean segmentos (rodillo, natación, sin traza guardada) no hay nada, y ni se mira la base", async () => {
    base = baseDePrueba(tablas());
    expect(await leerSegmentosDeLaActividad("i100", "VirtualRide", null)).toBeNull();
    expect(await leerSegmentosDeLaActividad("i100", "Ride", true)).toBeNull();
    expect(await leerSegmentosDeLaActividad("i100", "Swim", null)).toBeNull();
    expect(base.lecturas).toEqual([]);
    expect(await leerSegmentosDeLaActividad("i999", "Ride", null)).toBeNull();
  });

  it("sin segmentos suyos: ningún paso y la cuesta de la salida, propuesta", async () => {
    base = baseDePrueba(tablas());
    const r = (await leerSegmentosDeLaActividad("i100", "Ride", null))!;
    expect(r.deporte).toBe("bici");
    expect(r.pasos).toEqual([]);
    expect(r.subidas).toHaveLength(1);
    expect(Math.abs(r.subidas[0].desdeM - 2000)).toBeLessThan(150);
    expect(Math.abs(r.subidas[0].hastaM - 3800)).toBeLessThan(150);
  });

  it("con esa cuesta ya guardada: sale en «Segmentos» con su puesto entre todas las veces, y deja de proponerse", async () => {
    const otros = [
      paso({ id: "p0", actividad_id: "i050", inicio_at: "2026-06-03T08:00:00Z", duracion_s: T1 - T0 - 20 }),
      paso({ id: "p2", actividad_id: "i070", inicio_at: "2026-08-03T08:00:00Z", duracion_s: T1 - T0 + 30 }),
    ];
    base = baseDePrueba(tablas([paso({}), ...otros], [{ id: "s1", athlete_id: ATLETA, nombre: "Cuesta de la presa", deporte: "bici", tipo: "subida" }]));
    const r = (await leerSegmentosDeLaActividad("i100", "Ride", null))!;
    expect(r.pasos).toHaveLength(1);
    expect(r.pasos![0]).toMatchObject({ segmento: { id: "s1", nombre: "Cuesta de la presa" }, puesto: 2, de: 3, deltaS: 20, esElMejor: false });
    expect(r.subidas).toEqual([]);
  });

  it("un paso por un segmento que no es suyo (de su entrenador: aún no lo ve) ni sale ni tapa la subida", async () => {
    base = baseDePrueba(tablas([paso({ segmento_id: "del-entrenador" })], []));
    const r = (await leerSegmentosDeLaActividad("i100", "Ride", null))!;
    expect(r.pasos).toEqual([]);
    expect(r.subidas).toHaveLength(1);
  });

  it("SOLO LEE: ni una escritura ni una llamada a función", async () => {
    base = baseDePrueba(tablas([paso({})], [{ id: "s1", athlete_id: ATLETA, nombre: "Cuesta", deporte: "bici", tipo: "subida" }]));
    await leerSegmentosDeLaActividad("i100", "Ride", null);
    expect(base.escrituras).toEqual([]);
    expect(base.rpcs).toEqual([]);
  });

  it("sin las tablas (migración sin aplicar) no hay pasos ni propuestas, pero se puede crear; otro fallo se dice (`pasos: null`)", async () => {
    base = baseDePrueba(tablas(), { errores: { segmento_pasos: { code: "PGRST205", message: "no existe" } } });
    expect(await leerSegmentosDeLaActividad("i100", "Ride", null)).toEqual({ deporte: "bici", pasos: [], subidas: [] });
    base = baseDePrueba(tablas(), { errores: { segmento_pasos: { code: "57014", message: "timeout" } } });
    expect(await leerSegmentosDeLaActividad("i100", "Ride", null)).toEqual({ deporte: "bici", pasos: null, subidas: [] });
  });
});

describe("leerOrigenDeRuta", () => {
  const forma = codificarRuta(Array.from({ length: 11 }, (_, i) => ({ lat: aGrados([i * 100, 0])[0], lon: aGrados([i * 100, 0])[1], ele: 800 + i })));
  const ruta = (extra: Record<string, unknown> = {}) => ({ id: "r1", athlete_id: ATLETA, nombre: "La vuelta al pantano", deporte: "bici", puntos: forma.polilinea, alturas: forma.alturas, en_linea_recta: false, ...extra });

  it("da la forma guardada de la ruta, tal cual, para la pantalla de crear", async () => {
    base = baseDePrueba({ athlete_routes: [ruta()] });
    expect(await leerOrigenDeRuta("r1")).toEqual({
      estado: "ok",
      datos: { de: "ruta", rutaId: "r1", nombre: "La vuelta al pantano", deporte: "bici", puntos: forma.polilinea, alturas: forma.alturas },
    });
  });

  it("una ruta que no es suya, que no existe o en línea recta entre pueblos no sirve", async () => {
    base = baseDePrueba({ athlete_routes: [ruta({ athlete_id: "otro" })] });
    expect(await leerOrigenDeRuta("r1")).toEqual({ estado: "ok", datos: null });
    base = baseDePrueba({ athlete_routes: [ruta({ en_linea_recta: true })] });
    expect(await leerOrigenDeRuta("r1")).toEqual({ estado: "ok", datos: null });
  });

  it("un fallo de la base no es «no existe»", async () => {
    base = baseDePrueba({ athlete_routes: [] }, { errores: { athlete_routes: { code: "57014", message: "timeout" } } });
    expect(await leerOrigenDeRuta("r1")).toEqual({ estado: "error" });
  });
});
