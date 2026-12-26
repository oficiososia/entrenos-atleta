import { beforeEach, describe, expect, it, vi } from "vitest";

import { filaDeLaTraza, trazaResumidaDeLaSerie } from "@/lib/actividades/traza-resumida";
import { codificarRuta } from "@/lib/rutas/forma-de-la-ruta";

import { baseDePrueba, type BaseDePrueba } from "./base-de-prueba";
import { instanteALaDistancia } from "./medidas";
import { aGrados, camino, salidaPor } from "./salida-inventada";

let base: BaseDePrueba;
vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), cache: <T,>(f: T) => f }));
vi.mock("@/lib/auth", () => ({ currentAthleteIdOrNull: async () => ATLETA, getCurrentAthlete: async () => ({ id: ATLETA, coach_id: suEntrenador }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => base.cliente }));

import { acabarSegmentos, empezarSegmentosDeLaActividad, leerActividadesConRecorrido, leerMisSegmentos, leerOrigenDeActividad, leerOrigenDeRuta, leerSegmento, leerSegmentosDeLaActividad, leerSegmentosDeLaSesion } from "./segmentos-queries";

const ATLETA = "00000000-0000-0000-0000-000000000021";
const COACH = "00000000-0000-0000-0000-000000000001";
let suEntrenador: string | null = COACH;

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

/**
 * Cada paso trae su segmento embebido (`segmentos(…)`), como lo da PostgREST:
 * el de su clave ajena, o `null` si la RLS no se lo deja ver (aquí: si no está).
 */
const tablas = (pasos: Array<Record<string, unknown>> = [], segmentos: Array<Record<string, unknown>> = []): Record<string, Array<Record<string, unknown>>> => ({
  actividad_trazas: [{ ...filaDeLaTraza(TRAZA, "i100", ATLETA) }],
  segmento_pasos: pasos.map((p) => ({ ...p, segmentos: segmentos.find((s) => s.id === p.segmento_id) ?? null })),
  segmentos,
});

beforeEach(() => {
  suEntrenador = COACH;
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

  it("un paso por un segmento de SU entrenador sale, marcado, y tapa la subida", async () => {
    base = baseDePrueba(tablas([paso({ segmento_id: "c1" })], [{ id: "c1", athlete_id: null, coach_id: COACH, nombre: "Puerto del entrenador", deporte: "bici", tipo: "subida" }]));
    const r = (await leerSegmentosDeLaActividad("i100", "Ride", null))!;
    expect(r.pasos).toHaveLength(1);
    expect(r.pasos![0]).toMatchObject({ segmento: { id: "c1", nombre: "Puerto del entrenador", delEntrenador: true }, puesto: 1, de: 1, esElMejor: true });
    expect(r.subidas).toEqual([]);
  });

  it("un paso por un segmento que no ve (la base no se lo devuelve, o es de otro entrenador) ni sale ni tapa la subida", async () => {
    base = baseDePrueba(tablas([paso({ segmento_id: "ajeno" })], [{ id: "ajeno", athlete_id: null, coach_id: "otro-coach", nombre: "De otro", deporte: "bici", tipo: "subida" }]));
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
    expect(await leerSegmentosDeLaActividad("i100", "Ride", null)).toEqual({ actividadId: "i100", deporte: "bici", pasos: [], subidas: [] });
    base = baseDePrueba(tablas(), { errores: { segmento_pasos: { code: "57014", message: "timeout" } } });
    expect(await leerSegmentosDeLaActividad("i100", "Ride", null)).toEqual({ actividadId: "i100", deporte: "bici", pasos: null, subidas: [] });
  });
});

describe("las dos fases de los segmentos de una actividad", () => {
  const SUYO = { id: "s1", athlete_id: ATLETA, nombre: "Cuesta de la presa", deporte: "bici", tipo: "subida" };

  it("sin pasos, la primera lo deja acabado: la segunda no lee nada", async () => {
    base = baseDePrueba(tablas());
    const e = (await empezarSegmentosDeLaActividad("i100", "Ride", null))!;
    expect(e).toMatchObject({ acabado: true, actividadId: "i100", datos: { pasos: [] } });
    expect(base.lecturas.sort()).toEqual(["actividad_trazas", "segmento_pasos"]);
    const r = await acabarSegmentos(e);
    expect(r.subidas).toHaveLength(1);
    expect(base.lecturas).toHaveLength(2);
  });

  it("si los pasos no se pueden leer, también: y se dice", async () => {
    base = baseDePrueba(tablas(), { errores: { segmento_pasos: { code: "57014", message: "timeout" } } });
    expect(await empezarSegmentosDeLaActividad("i100", "Ride", null)).toMatchObject({ acabado: true, datos: { pasos: null, subidas: [] } });
  });

  /** Lo que se pide de cada tabla (la base de mentira no mira el `select`). */
  const espiarSelects = () => {
    const selects: string[] = [];
    const from = base.cliente.from;
    base.cliente.from = (tabla: string) => {
      const q = from(tabla);
      const select = q.select;
      q.select = (columnas: string) => (selects.push(`${tabla}: ${columnas}`), select(columnas));
      return q;
    };
    return selects;
  };

  it("con pasos, la primera ya lo sabe todo menos el puesto; la segunda solo lee las demás veces, no los segmentos", async () => {
    // Dos veces por el suyo y una por el de su entrenador, sin orden: salen por su hora.
    const DEL_COACH = { id: "c1", athlete_id: null, coach_id: COACH, nombre: "Puerto del entrenador", deporte: "bici", tipo: "subida" };
    const deLaSalida = [
      paso({ id: "p9", indice: 2, inicio_at: "2026-10-12T09:10:00Z", calidad: "gps_dudoso" }),
      paso({}),
      paso({ id: "p5", segmento_id: "c1", inicio_at: "2026-10-12T08:40:00Z", potencia_w: null }),
    ];
    base = baseDePrueba(tablas([...deLaSalida, paso({ id: "p0", actividad_id: "i050", duracion_s: T1 - T0 - 20 })], [SUYO, DEL_COACH]));
    const selects = espiarSelects();
    const e = (await empezarSegmentosDeLaActividad("i100", "Ride", null))!;
    if (e.acabado) throw new Error("tenía que quedar a medias");
    expect(e.previsto.pasos.map((p) => [p.paso.id, p.segmento.nombre, p.segmento.delEntrenador, p.enEstaSalida, p.conPuesto])).toEqual([
      ["p1", "Cuesta de la presa", false, 2, true],
      ["p5", "Puerto del entrenador", true, 1, true],
      ["p9", "Cuesta de la presa", false, 2, false],
    ]);
    expect(e.previsto.subidas).toEqual([]);
    expect(base.lecturas.sort()).toEqual(["actividad_trazas", "segmento_pasos"]);
    expect(selects.filter((s) => s.includes("segmentos("))).toEqual([expect.stringMatching(/^segmento_pasos: .*segmentos\(id, nombre, deporte, tipo, athlete_id, coach_id\)$/)]);

    const r = await acabarSegmentos(e);
    expect(base.lecturas.slice(2)).toEqual(["segmento_pasos"]);
    expect(selects.at(-1)).not.toContain("segmentos(");
    // Mismas filas, en el mismo orden, con lo que faltaba.
    expect(r.pasos!.map(({ paso: p, segmento, enEstaSalida, puesto }) => ({ paso: p, segmento, enEstaSalida, conPuesto: puesto != null }))).toEqual(e.previsto.pasos);
    expect(r.pasos!.map((p) => [p.puesto, p.de, p.deltaS])).toEqual([
      [2, 2, 20],
      [1, 1, 0],
      [null, 2, 20],
    ]);
    expect(r).toEqual(await leerSegmentosDeLaActividad("i100", "Ride", null));
  });

  it("si no ve el segmento de ningún paso, acaba en la primera: sin pasos y con la subida propuesta", async () => {
    base = baseDePrueba(tablas([paso({ segmento_id: "ajeno" })]));
    const e = (await empezarSegmentosDeLaActividad("i100", "Ride", null))!;
    if (!e.acabado) throw new Error("tenía que quedar acabado");
    expect(e.datos.pasos).toEqual([]);
    expect(e.datos.subidas).toHaveLength(1);
    expect(await acabarSegmentos(e)).toBe(e.datos);
    expect(base.lecturas).toHaveLength(2);
  });

  it("el de otra persona que la base sí le devuelve (quien además entrena) ni se enseña, ni se cuenta, ni tapa una subida", async () => {
    // El suyo es un repecho del llano; los ajenos cubren la cuesta entera.
    const enElLlano = paso({ id: "p1", t_inicio_s: 0, duracion_s: 60 });
    const ajenos = [
      { id: "x1", athlete_id: "otra-atleta", coach_id: null, nombre: "De otra atleta", deporte: "bici", tipo: "subida" },
      { id: "x2", athlete_id: null, coach_id: "otro-coach", nombre: "De otro entrenador", deporte: "bici", tipo: "subida" },
    ];
    const pasos = [enElLlano, paso({ id: "p2", segmento_id: "x1" }), paso({ id: "p3", segmento_id: "x2" })];
    // También sin entrenador: que ninguno de los dos lo tenga no los hace suyos.
    for (const entrenador of [COACH, null]) {
      suEntrenador = entrenador;
      base = baseDePrueba(tablas(pasos, [SUYO, ...ajenos]));
      const e = (await empezarSegmentosDeLaActividad("i100", "Ride", null))!;
      if (e.acabado) throw new Error("tenía que quedar a medias");
      expect(e.previsto.pasos.map((p) => p.paso.id)).toEqual(["p1"]);
      expect(e.previsto.subidas).toHaveLength(1);
      const r = await acabarSegmentos(e);
      expect(r.pasos!.map((p) => p.segmento.nombre)).toEqual(["Cuesta de la presa"]);
      expect(r.subidas).toEqual(e.previsto.subidas);
    }
  });

  it("si las demás veces no se pueden leer, se dice", async () => {
    base = baseDePrueba(tablas([paso({})], [SUYO]));
    const e = (await empezarSegmentosDeLaActividad("i100", "Ride", null))!;
    base = baseDePrueba(tablas(), { errores: { segmento_pasos: { code: "57014", message: "timeout" } } });
    expect(await acabarSegmentos(e)).toEqual({ actividadId: "i100", deporte: "bici", pasos: null, subidas: [] });
  });
});

describe("los segmentos de su entrenador en la lista y en la ficha", () => {
  const fila = (id: string, dueno: Record<string, unknown>, nombre: string) => ({
    id,
    athlete_id: null,
    coach_id: null,
    ...dueno,
    nombre,
    deporte: "bici",
    tipo: "subida",
    largo_m: 1800,
    subida_m: 117,
    pendiente_pct: 6.5,
    tolerancia_m: 25,
    min_lat: 40,
    min_lon: -4,
    max_lat: 40.1,
    max_lon: -3.9,
    version: 1,
    buscado_at: "2026-10-12T09:00:00Z",
    archivado_at: null,
    created_at: `2026-10-0${id.length}T00:00:00Z`,
    puntos: "_p~iF~ps|U_ulLnnqC",
    alturas: null,
  });
  const SEGMENTOS = [
    fila("s1", { athlete_id: ATLETA }, "El suyo"),
    fila("c1", { coach_id: COACH }, "Con un tiempo suyo"),
    fila("c22", { coach_id: COACH }, "Aún sin pasar"),
    fila("x333", { coach_id: "otro-coach" }, "De otro entrenador"),
    fila("y4444", { athlete_id: "otra-atleta" }, "De otra atleta"),
  ];
  // Un paso suyo por el del entrenador, y uno de OTRA atleta por el mismo (la base no se lo daría; aquí, por si acaso).
  const PASOS = [paso({ id: "p1", segmento_id: "c1" }), paso({ id: "p9", segmento_id: "c1", athlete_id: "otra-atleta", duracion_s: 1 })];

  it("la lista lleva los suyos y los de su entrenador en los que tiene algún tiempo, marcados; el resumen es solo de SUS pasos", async () => {
    base = baseDePrueba({ segmentos: SEGMENTOS, segmento_pasos: PASOS });
    const r = await leerMisSegmentos();
    if (r.estado !== "ok") throw new Error(r.estado);
    expect(r.datos.map((s) => [s.nombre, s.delEntrenador, s.resumen.veces])).toEqual([
      ["Con un tiempo suyo", true, 1],
      ["El suyo", false, 0],
    ]);
    expect(r.datos[0].resumen.mejor?.duracionS).toBeCloseTo(T1 - T0, 3);
  });

  it("la ficha de uno del entrenador enseña solo SUS pasos; sin ninguno suyo, o de otro, no existe", async () => {
    base = baseDePrueba({ segmentos: SEGMENTOS, segmento_pasos: PASOS });
    const r = await leerSegmento("c1");
    if (r.estado !== "ok" || !r.datos) throw new Error("no se leyó");
    expect(r.datos.segmento).toMatchObject({ nombre: "Con un tiempo suyo", delEntrenador: true });
    expect(r.datos.pasos.map((p) => p.id)).toEqual(["p1"]);
    expect(await leerSegmento("c22")).toEqual({ estado: "ok", datos: null });
    expect(await leerSegmento("x333")).toEqual({ estado: "ok", datos: null });
    expect(await leerSegmento("y4444")).toEqual({ estado: "ok", datos: null });
    expect((await leerSegmento("s1")).estado).toBe("ok");
    expect(base.escrituras).toEqual([]);
    expect(base.rpcs).toEqual([]);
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

describe("una salida que solo está en TrainingPeaks, con el recorrido que reimportó su entrenador (`tp-…`)", () => {
  const TP = "tp-30000000-0000-4000-8000-000000000001";
  const conTp = () => ({
    ...tablas([paso({ actividad_id: TP })], [{ id: "s1", athlete_id: ATLETA, nombre: "Cuesta de la presa", deporte: "bici", tipo: "subida" }]),
    actividad_trazas: [{ ...filaDeLaTraza(TRAZA, "i100", ATLETA) }, { ...filaDeLaTraza(TRAZA, TP, ATLETA) }],
    intervals_activities: [],
    trainingpeaks_activities: [{ id: TP, athlete_id: ATLETA, workout_day: "2025-03-01", sport_type: "Ride", moving_time_s: 1200, name: "Rodaje por la sierra" }],
    // `instante` suelto: la base de mentira no entiende `detalle->salida->>instante`.
    trainingpeaks_detalle: [{ actividad_id: TP, instante: "2025-03-01T08:00:00.000Z" }],
  });

  it("su detalle enseña sus pasos, medidos sobre SU traza; si la sesión también está en icu con traza, manda la de icu", async () => {
    base = baseDePrueba(conTp());
    const sola = (await leerSegmentosDeLaSesion({ intervals_id: null, trainingpeaks_id: TP, sport_type: "Ride", trainer: null }))!;
    expect(sola.actividadId).toBe(TP);
    expect(sola.pasos).toHaveLength(1);
    const fundida = (await leerSegmentosDeLaSesion({ intervals_id: "i100", trainingpeaks_id: TP, sport_type: "Ride", trainer: false }))!;
    expect(fundida.actividadId).toBe("i100");
    expect(base.escrituras).toEqual([]);
    expect(base.rpcs).toEqual([]);
  });

  it("se puede crear un segmento de ella: el origen dice su nombre y su día", async () => {
    base = baseDePrueba(conTp());
    const r = await leerOrigenDeActividad(TP);
    expect(r.estado === "ok" && r.datos).toMatchObject({ de: "actividad", actividadId: TP, nombre: "Rodaje por la sierra", dia: "2025-03-01", deporte: "bici" });
  });

  it("sale en la lista de salidas para elegir, con las de intervals.icu; la que está por las dos fuentes, UNA vez (la de icu)", async () => {
    const GEMELA = "tp-30000000-0000-4000-8000-000000000002";
    const t = conTp();
    base = baseDePrueba({
      ...t,
      intervals_activities: [{ id: "i100", athlete_id: ATLETA, type: "Ride", trainer: false, name: "Puerto", start_date: "2026-10-12T08:00:00Z", start_date_local: "2026-10-12T10:00:00", moving_time_s: 3600, distance_m: 6000 }],
      trainingpeaks_activities: [...t.trainingpeaks_activities, { id: GEMELA, athlete_id: ATLETA, workout_day: "2026-10-12", sport_type: "Ride", moving_time_s: 3610, name: "Puerto (TP)" }],
      actividad_trazas: [...t.actividad_trazas, { ...filaDeLaTraza(TRAZA, GEMELA, ATLETA) }],
    });
    const r = await leerActividadesConRecorrido();
    if (r.estado !== "ok") throw new Error(r.estado);
    expect(r.datos.map((s) => [s.id, s.nombre, s.dia, s.deporte])).toEqual([
      ["i100", "Puerto", "2026-10-12", "bici"],
      [TP, "Rodaje por la sierra", "2025-03-01", "bici"],
    ]);
    expect(base.escrituras).toEqual([]);
    expect(base.rpcs).toEqual([]);
  });

  it("si no se pueden leer, se dice (`error`), no una lista vacía", async () => {
    base = baseDePrueba(conTp(), { errores: { actividad_trazas: { code: "57014", message: "timeout" } } });
    expect(await leerActividadesConRecorrido()).toEqual({ estado: "error" });
  });
});
