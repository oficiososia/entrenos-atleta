import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * El detalle de una actividad, de las dos fuentes que quedan. Una sesión que
 * solo llega por TrainingPeaks (`tp-<uuid>`) trae el resumen y lo que el
 * atleta anotó, y NADA más: ni hora, ni streams, ni enlace a otra plataforma.
 * La pantalla tiene que abrirla, decir por qué no hay gráficas y no ofrecer lo
 * que no puede hacer. Una de intervals.icu (`i…`) enlaza a intervals.icu y, si
 * no tiene detalle guardado, se lo pide a intervals.icu (y a nadie más).
 *
 * La actividad que se pinta sale del fundidor REAL (`resolverActividades`), no
 * de un objeto a mano: lo que la pantalla recibe es lo que la fusión produce.
 */

const { leerActividad, getIcuToken, traerDetalleIcu, notFound, redirect } = vi.hoisted(() => ({
  leerActividad: vi.fn(),
  getIcuToken: vi.fn(),
  traerDetalleIcu: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));

vi.mock("next/navigation", () => ({ notFound, redirect }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "a1", body_weight_kg: 70 })) }));
vi.mock("@/lib/athlete/zones-queries", () => ({ getUmbralesVigentes: vi.fn(async () => null) }));
vi.mock("@/lib/intervals-icu/rpc", () => ({ getIcuToken }));
vi.mock("@/lib/intervals-icu/detalle", () => ({ traerDetalleIcu }));
vi.mock("@/lib/actividades/leer", () => ({ leerActividad }));
// «Mis segmentos»: lo que la actividad tiene de ellos (por defecto, `null`: de ella no se crea ninguno) y la medición
// al traer su traza. Las tablas se sustituyen por una marca, como las demás piezas.
const { leerSegmentosDeLaSesion, detectarAlLlegar } = vi.hoisted(() => ({
  leerSegmentosDeLaSesion: vi.fn(async (): Promise<unknown> => null),
  detectarAlLlegar: vi.fn(async (): Promise<number> => 0),
}));
vi.mock("@/lib/segmentos/segmentos-queries", () => ({ leerSegmentosDeLaSesion }));
vi.mock("@/lib/segmentos/al-llegar", () => ({ detectarAlLlegar }));
vi.mock("@/components/segmentos/segmentos-de-la-actividad", () => ({
  SegmentosDeLaActividad: ({ actividadId }: { actividadId: string }) => createElement("div", { "data-pieza": "segmentos", "data-actividad": actividadId }),
}));
// Lo que tocaba (la sesión con la que casó): por defecto, ninguna.
const { fetchMyAssignments } = vi.hoisted(() => ({ fetchMyAssignments: vi.fn(async (): Promise<unknown[]> => []) }));
vi.mock("@/lib/athlete/queries", () => ({ fetchMyAssignments }));

// Las piezas gráficas se sustituyen por una marca con su nombre: aquí se
// comprueba SI la pantalla las pone, no cómo se dibujan.
vi.mock("@/components/actividades/zone-bars", () => ({ ZoneBars: () => createElement("div", { "data-pieza": "zonas" }) }));
vi.mock("@/components/actividades/streams-chart", () => ({
  StreamsChart: () => createElement("div", { "data-pieza": "grafica" }),
}));
vi.mock("@/components/actividades/compliance-ribbon", () => ({
  ComplianceRibbon: () => createElement("div", { "data-pieza": "cinta" }),
}));
vi.mock("@/components/actividades/auto-intervals-list", () => ({
  AutoIntervalsList: () => createElement("div", { "data-pieza": "intervalos" }),
}));
// `hayDetalleDelRecorrido` es la de verdad: decide si existe la pestaña.
vi.mock("@/components/actividades/detalle-del-recorrido", async (original) => ({
  ...(await original<typeof import("@/components/actividades/detalle-del-recorrido")>()),
  DetalleDelRecorrido: () => createElement("div", { "data-pieza": "recorrido" }),
}));
vi.mock("@/components/actividades/mapa-del-recorrido", () => ({
  MapaDelRecorrido: () => createElement("div", { "data-pieza": "mapa" }),
}));
// Lo reconstruido de la serie: aquí se finge (sus cuentas tienen sus propios tests).
const { leerDetalleCompleto } = vi.hoisted(() => ({
  leerDetalleCompleto: vi.fn(async () => ({ detalle: null, marcas: { distancia: [], potencia: [] }, clima: null })),
}));
vi.mock("@/lib/actividades/detalle-queries", () => ({ leerDetalleCompleto }));

import { resolverActividades, type FilaIntervals, type FilaTp } from "@/lib/actividades/fusion";

import ActivityDetailPage from "./page";

const ID_TP = "tp-00000000-0000-0000-0000-000000000001";
const ID_ICU = "i77181234";

const filaTp = (over: Partial<FilaTp> = {}): FilaTp => ({
  id: ID_TP,
  athlete_id: "a1",
  workout_day: "2026-03-14",
  start_date_local: "2026-03-14T00:00:00+00:00",
  sport_type: "Ride",
  name: "Fondo con rampas",
  moving_time_s: 10800,
  distance_m: 82000,
  average_heartrate: 141,
  average_watts: 198,
  rpe: 7,
  sensacion: 4,
  comentario_atleta: "Las piernas respondieron hasta el final.",
  comentario_entrenador: "Bien. Mañana descanso total.",
  ...over,
});

const filaIcu = (over: Partial<FilaIntervals> = {}): FilaIntervals => ({
  id: ID_ICU,
  athlete_id: "a1",
  source: "GARMIN_CONNECT",
  start_date: "2026-03-14T08:30:00Z",
  start_date_local: "2026-03-14T09:30:00",
  name: "Fondo con rampas",
  type: "Ride",
  moving_time_s: 10800,
  distance_m: 82000,
  ...over,
});

async function pintar(id: string) {
  const el = await ActivityDetailPage({
    params: Promise.resolve({ id }),
    searchParams: Promise.resolve({}),
  });
  return renderToStaticMarkup(el);
}

/** La actividad ya fundida por el fundidor real, tal como la entrega `leerActividad`. */
function devolver(icu: FilaIntervals[], tp: FilaTp[], id: string) {
  const actividad = resolverActividades(icu, tp).find((a) => a.id === id || a.trainingpeaks_id === id) ?? null;
  leerActividad.mockResolvedValue({ ok: true, actividad });
  return actividad;
}

beforeEach(() => {
  vi.clearAllMocks();
  // Sin permiso de intervals.icu: no hay de dónde traer el detalle que falta.
  getIcuToken.mockResolvedValue(null);
});

describe("detalle de una actividad que solo llega por TrainingPeaks", () => {
  it("abre y pide la actividad por ese id", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(notFound).not.toHaveBeenCalled();
    expect(leerActividad).toHaveBeenCalledWith(expect.anything(), ID_TP, expect.anything());
    expect(out).toContain("Fondo con rampas");
    expect(out).toContain("Vía TrainingPeaks");
  });

  it("enseña el día y NO una hora (la medianoche del día no es una hora)", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    // El día es el título, como en el detalle del día (`tituloDelDia`).
    expect(out).toContain("14 de marzo");
    expect(out).not.toMatch(/\d{1,2}:\d{2}/);
  });

  it("enseña el RPE, la sensación y los dos comentarios", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).toContain("Notas de TrainingPeaks");
    expect(out).toContain("Esfuerzo percibido (RPE)");
    expect(out).toContain(">7<");
    expect(out).toContain(">4<");
    expect(out).toContain("Las piernas respondieron hasta el final.");
    expect(out).toContain("Lo que te escribió tu entrenador");
    expect(out).toContain("Bien. Mañana descanso total.");
  });

  it("dice por qué no hay gráfica en vez de dejar el hueco, y no pone ninguna pieza gráfica", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).toContain("Sin gráfica ni mapa: TrainingPeaks solo envía el resumen.");
    for (const pieza of ["grafica", "zonas", "recorrido", "intervalos", "mapa"]) {
      expect(out).not.toContain(`data-pieza="${pieza}"`);
    }
  });

  it("no enlaza a otra plataforma ni intenta traer el detalle: no hay de dónde", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).not.toContain("Ver en intervals.icu");
    expect(getIcuToken).not.toHaveBeenCalled();
    expect(traerDetalleIcu).not.toHaveBeenCalled();
  });

  it("sin RPE, sensación ni comentarios no pinta la tarjeta de notas (pero sí el aviso)", async () => {
    devolver(
      [],
      [filaTp({ rpe: null, sensacion: null, comentario_atleta: null, comentario_entrenador: null })],
      ID_TP,
    );

    const out = await pintar(ID_TP);

    expect(out).not.toContain("Notas de TrainingPeaks");
    expect(out).toContain("Sin gráfica ni mapa: TrainingPeaks solo envía el resumen.");
  });
});

describe("detalle de una actividad de intervals.icu", () => {
  it("con su hora, el enlace a intervals.icu y ningún botón de otra plataforma", async () => {
    devolver([filaIcu()], [], ID_ICU);

    const out = await pintar(ID_ICU);

    expect(out).toContain("Vía intervals.icu (Garmin)");
    expect(out).toMatch(/\d{1,2}:\d{2}/);
    expect(out).toContain("Ver en intervals.icu");
    expect(out).toContain(`https://intervals.icu/activities/${ID_ICU}`);
    expect(out).not.toContain("Re-sincronizar");
    expect(out).not.toMatch(/strava/i);
  });

  it("sin detalle guardado se lo pide a intervals.icu con el permiso del atleta", async () => {
    devolver([filaIcu()], [], ID_ICU);
    getIcuToken.mockResolvedValue("tok");
    traerDetalleIcu.mockResolvedValue({ ok: false });

    await pintar(ID_ICU);

    expect(getIcuToken).toHaveBeenCalledWith("a1");
    expect(traerDetalleIcu).toHaveBeenCalledWith(expect.objectContaining({ icuActivityId: ID_ICU }));
    // No se trajo nada: no hay traza nueva que medir.
    expect(detectarAlLlegar).not.toHaveBeenCalled();
  });

  it("si trae el detalle (y con él su traza), mide sus pasos por los segmentos; si ya lo tenía, no mide nada", async () => {
    devolver([filaIcu()], [], ID_ICU);
    getIcuToken.mockResolvedValue("tok");
    traerDetalleIcu.mockResolvedValue({ ok: true, streams: true, vueltas: false });
    await pintar(ID_ICU);
    expect(detectarAlLlegar).toHaveBeenCalledTimes(1);
    expect(detectarAlLlegar).toHaveBeenCalledWith(expect.anything(), ID_ICU);

    // Con el detalle ya guardado, abrir la actividad solo lee.
    vi.clearAllMocks();
    devolver([filaIcu({ detalle: { streams: { sampled_at_s: [0, 1], bucket_s: 1 } } } as never)], [], ID_ICU);
    await pintar(ID_ICU);
    expect(traerDetalleIcu).not.toHaveBeenCalled();
    expect(detectarAlLlegar).not.toHaveBeenCalled();
  });

  it("con TrainingPeaks del mismo día: los comentarios de allí, la hora de intervals.icu; sin aviso", async () => {
    devolver([filaIcu()], [filaTp()], ID_ICU);

    const out = await pintar(ID_ICU);

    expect(out).toContain("Vía intervals.icu (Garmin) + TrainingPeaks");
    expect(out).toContain("Las piernas respondieron hasta el final.");
    expect(out).toMatch(/\d{1,2}:\d{2}/);
    expect(out).not.toContain("Sin gráfica ni mapa: TrainingPeaks solo envía el resumen.");
  });

  it("pedida por el id de TrainingPeaks, redirige al id de intervals.icu: la actividad es una", async () => {
    devolver([filaIcu()], [filaTp()], ID_TP);

    await expect(pintar(ID_TP)).rejects.toThrow(`NEXT_REDIRECT /actividades/${ID_ICU}`);
  });
});

describe("el mapa del recorrido", () => {
  const detalle = (over: Record<string, unknown> = {}) => ({
    v: 1,
    salida: { instante: null, lat: null, lng: null },
    traza: "_p~iF~ps|U_ulLnnqC_mqNvxq`@",
    altitud: null,
    parciales: null,
    vueltas: null,
    largos: null,
    piscina_m: null,
    ...over,
  });

  it("con GPS va en el héroe, al pie de las cifras principales y fuera de las pestañas", async () => {
    devolver([filaIcu()], [], ID_ICU);
    leerDetalleCompleto.mockResolvedValueOnce({ detalle: detalle(), marcas: { distancia: [], potencia: [] }, clima: null } as never);

    const out = await pintar(ID_ICU);

    expect(out).toContain('data-pieza="mapa"');
    expect(out.indexOf('data-pieza="mapa"')).toBeGreaterThan(out.indexOf("Fondo con rampas"));
    expect(out.indexOf('data-pieza="mapa"')).toBeGreaterThan(out.indexOf("Distancia"));
    // Antes que cualquier pestaña: lo que hay detrás de «Secciones de la actividad».
    const pestanas = out.indexOf("Secciones de la actividad");
    if (pestanas >= 0) expect(out.indexOf('data-pieza="mapa"')).toBeLessThan(pestanas);
  });

  it("si la traza es lo único, no hay pestaña «Recorrido» vacía", async () => {
    devolver([filaIcu()], [], ID_ICU);
    leerDetalleCompleto.mockResolvedValueOnce({ detalle: detalle(), marcas: { distancia: [], potencia: [] }, clima: null } as never);

    const out = await pintar(ID_ICU);

    expect(out).not.toContain("?tab=recorrido");
    expect(out).not.toContain('data-pieza="recorrido"');
  });

  it("con parciales, la pestaña «Recorrido» sigue con ellos", async () => {
    devolver([filaIcu()], [], ID_ICU);
    const parciales = { cada_m: 5000, tramos: [] };
    leerDetalleCompleto.mockResolvedValueOnce({ detalle: detalle({ parciales }), marcas: { distancia: [], potencia: [] }, clima: null } as never);

    const out = await pintar(ID_ICU);

    expect(out).toContain("?tab=recorrido");
    expect(out).toContain('data-pieza="recorrido"');
    expect(out).toContain('data-pieza="mapa"');
  });

  it("«Crear segmento» sale bajo el mapa solo si la salida tiene un recorrido del que crearlo, y lleva su id", async () => {
    devolver([filaIcu()], [], ID_ICU);
    leerDetalleCompleto.mockResolvedValue({ detalle: detalle(), marcas: { distancia: [], potencia: [] }, clima: null } as never);
    expect(await pintar(ID_ICU)).not.toContain("Crear segmento");
    expect(leerSegmentosDeLaSesion).toHaveBeenCalledWith(expect.objectContaining({ intervals_id: ID_ICU, trainingpeaks_id: null, sport_type: "Ride" }));

    leerSegmentosDeLaSesion.mockResolvedValueOnce({ actividadId: ID_ICU, deporte: "bici", pasos: [], subidas: [] });
    const out = await pintar(ID_ICU);
    expect(out).toContain("Crear segmento");
    expect(out).toContain(`href="/rutas/segmentos/nuevo?actividad=${ID_ICU}"`);
    expect(out.indexOf("Crear segmento")).toBeGreaterThan(out.indexOf('data-pieza="mapa"'));
    // Sin segmentos por los que pasara ni subidas que proponer, no hay tablas (ni pestaña por ellas).
    expect(out).not.toContain('data-pieza="segmentos"');
    expect(out).not.toContain("?tab=recorrido");
    leerDetalleCompleto.mockResolvedValue({ detalle: null, marcas: { distancia: [], potencia: [] }, clima: null });
  });

  it("los segmentos por los que pasó y las subidas que se proponen van en «Recorrido», y bastan para que exista la pestaña", async () => {
    devolver([filaIcu()], [], ID_ICU);
    leerDetalleCompleto.mockResolvedValue({ detalle: detalle(), marcas: { distancia: [], potencia: [] }, clima: null } as never);
    const subida = { desdeM: 2000, hastaM: 3800, largoM: 1800, pendientePct: 6.5, subidaM: 117, duracionS: 462, potenciaW: 262, velocidadMs: 3.9 };

    leerSegmentosDeLaSesion.mockResolvedValueOnce({ actividadId: ID_ICU, deporte: "bici", pasos: [], subidas: [subida] });
    let out = await pintar(ID_ICU);
    expect(out).toContain("?tab=recorrido");
    expect(out).toContain(`data-pieza="segmentos" data-actividad="${ID_ICU}"`);

    // Si los pasos no se pudieron leer, la pieza sale igual (es ella la que lo dice).
    leerSegmentosDeLaSesion.mockResolvedValueOnce({ actividadId: ID_ICU, deporte: "bici", pasos: null, subidas: [] });
    out = await pintar(ID_ICU);
    expect(out).toContain('data-pieza="segmentos"');
    leerDetalleCompleto.mockResolvedValue({ detalle: null, marcas: { distancia: [], potencia: [] }, clima: null });
  });

  it("sin GPS no hay mapa (ni hueco)", async () => {
    devolver([filaIcu()], [], ID_ICU);
    const parciales = { cada_m: 5000, tramos: [] };
    leerDetalleCompleto.mockResolvedValueOnce({ detalle: detalle({ traza: null, parciales }), marcas: { distancia: [], potencia: [] }, clima: null } as never);

    const out = await pintar(ID_ICU);

    expect(out).not.toContain('data-pieza="mapa"');
  });
});

describe("lo que tocaba", () => {
  it("si casó con una sesión del día, la nombra, compara con lo prescrito y lleva a esa sesión", async () => {
    devolver([], [filaTp()], ID_TP);
    fetchMyAssignments.mockResolvedValueOnce([
      {
        id: "s1",
        scheduled_date: "2026-03-14",
        title: "Fondo largo",
        tipo: null,
        structure: null,
        planned: { duration_s: 12000, distance_m: 0 },
        actividades_emparejadas: [{ activity: { id: ID_TP } }],
      },
    ]);

    const out = await pintar(ID_TP);

    expect(fetchMyAssignments).toHaveBeenCalledWith({ from: "2026-03-14", to: "2026-03-14" });
    expect(out).toContain("Lo que tocaba");
    expect(out).toContain("Fondo largo");
    // 10 800 s hechos de 12 000 prescritos; sin distancia en el plan, no se compara.
    expect(out).toContain("90 % del plan");
    expect(out).not.toContain("Distancia del plan");
    // A ESA sesión del día, no a la primera (`lib/detalle-sesion/enlace.ts`).
    expect(out).toContain('href="/calendario/dia/2026-03-14?sesion=s1"');
  });

  it("sin sesión con la que casar, no hay tarjeta", async () => {
    devolver([], [filaTp()], ID_TP);
    expect(await pintar(ID_TP)).not.toContain("Lo que tocaba");
  });
});

describe("ids que no son de ninguna fuente", () => {
  it("un id inventado es un 404 y no llega a leer nada", async () => {
    await expect(pintar("tp-no-es-un-uuid")).rejects.toThrow("NEXT_NOT_FOUND");

    expect(leerActividad).not.toHaveBeenCalled();
  });

  it("un id de solo dígitos (de la fuente retirada) es un 404 y no llega a leer nada", async () => {
    await expect(pintar("16034977123")).rejects.toThrow("NEXT_NOT_FOUND");

    expect(leerActividad).not.toHaveBeenCalled();
  });

  it("un tp-… que no existe en la base es un 404", async () => {
    leerActividad.mockResolvedValue({ ok: true, actividad: null });

    await expect(pintar(ID_TP)).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
