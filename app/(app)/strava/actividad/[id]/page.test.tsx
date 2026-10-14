import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * El detalle de una actividad ante la tercera fuente. Una sesión que solo
 * llega por TrainingPeaks (`tp-<uuid>`) trae el resumen y lo que el atleta
 * anotó, y NADA más: ni hora, ni streams, ni mapa, ni clima, ni enlace a otra
 * plataforma. La pantalla tiene que abrirla (antes era un 404), decir por qué
 * no hay gráficas y no ofrecer lo que no puede hacer (re-sincronizar con Strava).
 *
 * La actividad que se pinta sale del fundidor REAL (`resolverActividades`), no
 * de un objeto a mano: lo que la pantalla recibe es lo que la fusión produce.
 */

const { leerActividad, fetchAndStoreActivityDetail, getIcuToken, traerDetalleIcu, notFound, redirect } = vi.hoisted(
  () => ({
    leerActividad: vi.fn(),
    fetchAndStoreActivityDetail: vi.fn(),
    getIcuToken: vi.fn(),
    traerDetalleIcu: vi.fn(),
    notFound: vi.fn(() => {
      throw new Error("NEXT_NOT_FOUND");
    }),
    redirect: vi.fn((to: string) => {
      throw new Error(`NEXT_REDIRECT ${to}`);
    }),
  }),
);

vi.mock("next/navigation", () => ({ notFound, redirect }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "a1", body_weight_kg: 70 })) }));
vi.mock("@/lib/athlete/zones-queries", () => ({ getUmbralesVigentes: vi.fn(async () => null) }));
vi.mock("@/lib/strava/detail", () => ({ fetchAndStoreActivityDetail }));
vi.mock("@/lib/intervals-icu/rpc", () => ({ getIcuToken }));
vi.mock("@/lib/intervals-icu/detalle", () => ({ traerDetalleIcu }));
vi.mock("@/lib/actividades/leer", () => ({ leerActividad }));

// Las piezas gráficas se sustituyen por una marca con su nombre: aquí se
// comprueba SI la pantalla las pone, no cómo se dibujan (traen mapas y SVG).
vi.mock("@/components/strava/activity-map", () => ({ ActivityMap: () => createElement("div", { "data-pieza": "mapa" }) }));
vi.mock("@/components/strava/activity-weather", () => ({
  ActivityWeather: () => createElement("div", { "data-pieza": "clima" }),
}));
vi.mock("@/components/strava/zone-bars", () => ({ ZoneBars: () => createElement("div", { "data-pieza": "zonas" }) }));
vi.mock("@/components/strava/splits-table", () => ({
  SplitsTable: () => createElement("div", { "data-pieza": "splits" }),
}));
vi.mock("@/components/strava/best-efforts", () => ({
  BestEfforts: () => createElement("div", { "data-pieza": "marcas" }),
}));
vi.mock("@/components/strava/streams-chart", () => ({
  StreamsChart: () => createElement("div", { "data-pieza": "grafica" }),
}));
vi.mock("@/components/strava/compliance-ribbon", () => ({
  ComplianceRibbon: () => createElement("div", { "data-pieza": "cinta" }),
}));
vi.mock("@/components/strava/auto-intervals-list", () => ({
  AutoIntervalsList: () => createElement("div", { "data-pieza": "intervalos" }),
}));
vi.mock("@/components/strava/laps-table", () => ({ LapsTable: () => createElement("div", { "data-pieza": "vueltas" }) }));
vi.mock("@/components/strava/swim-lengths", () => ({
  SwimLengths: () => createElement("div", { "data-pieza": "largos" }),
}));
vi.mock("@/components/strava/swim-open-water", () => ({
  SwimOpenWater: () => createElement("div", { "data-pieza": "aguas-abiertas" }),
}));

import { resolverActividades, type FilaStrava, type FilaTp } from "@/lib/actividades/fusion";

import ActivityDetailPage from "./page";

const ID_TP = "tp-00000000-0000-0000-0000-000000000001";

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

const filaStrava = (over: Partial<FilaStrava> = {}): FilaStrava => ({
  id: 999,
  athlete_id: "a1",
  start_date: "2026-03-14T08:30:00Z",
  start_date_local: "2026-03-14T09:30:00Z",
  name: "Fondo con rampas",
  sport_type: "Ride",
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
function devolver(strava: FilaStrava[], tp: FilaTp[], id: string) {
  const actividad = resolverActividades(strava, [], tp).find((a) => a.id === id || a.trainingpeaks_id === id) ?? null;
  leerActividad.mockResolvedValue({ ok: true, actividad });
  return actividad;
}

beforeEach(() => {
  vi.clearAllMocks();
  // Sin detalle guardado, la pantalla se lo pide a Strava (si la actividad es
  // suya): aquí Strava no tiene nada que dar.
  fetchAndStoreActivityDetail.mockResolvedValue({ ok: false, error: "sin detalle" });
});

describe("detalle de una actividad que solo llega por TrainingPeaks", () => {
  it("abre (el id tp-… ya no es un 404) y pide la actividad por ese id", async () => {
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

    expect(out).toContain("14 de marzo de 2026");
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

    expect(out).toContain("Esta sesión llega solo desde TrainingPeaks");
    for (const pieza of ["grafica", "mapa", "clima", "zonas", "splits", "vueltas", "marcas", "intervalos"]) {
      expect(out).not.toContain(`data-pieza="${pieza}"`);
    }
  });

  it("no ofrece volver a sincronizar ni enlaza a otra plataforma", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).not.toContain("Re-sincronizar");
    expect(out).not.toContain("Ver en Strava");
    expect(out).not.toContain("Ver en intervals.icu");
    expect(out).not.toContain("/api/strava/activity/");
  });

  it("no intenta traer el detalle a Strava ni a intervals.icu: no hay de dónde", async () => {
    devolver([], [filaTp()], ID_TP);

    await pintar(ID_TP);

    expect(fetchAndStoreActivityDetail).not.toHaveBeenCalled();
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
    expect(out).toContain("Esta sesión llega solo desde TrainingPeaks");
  });
});

describe("detalle de una actividad que Strava y TrainingPeaks traen juntas", () => {
  it("TrainingPeaks aporta los comentarios; la hora y los botones son de Strava; sin aviso", async () => {
    devolver([filaStrava()], [filaTp()], "999");

    const out = await pintar("999");

    expect(out).toContain("Vía Strava + TrainingPeaks");
    expect(out).toContain("Las piernas respondieron hasta el final.");
    expect(out).toMatch(/\d{1,2}:\d{2}/);
    expect(out).toContain("Ver en Strava");
    expect(out).toContain("Re-sincronizar");
    expect(out).not.toContain("Esta sesión llega solo desde TrainingPeaks");
  });

  it("pedida por el id de TrainingPeaks, redirige al id de Strava: la actividad es una", async () => {
    devolver([filaStrava()], [filaTp()], ID_TP);

    await expect(pintar(ID_TP)).rejects.toThrow("NEXT_REDIRECT /strava/actividad/999");
  });
});

describe("ids que no son de ninguna fuente", () => {
  it("un id inventado es un 404 y no llega a leer nada", async () => {
    await expect(pintar("tp-no-es-un-uuid")).rejects.toThrow("NEXT_NOT_FOUND");

    expect(leerActividad).not.toHaveBeenCalled();
  });

  it("un tp-… que no existe en la base es un 404", async () => {
    leerActividad.mockResolvedValue({ ok: true, actividad: null });

    await expect(pintar(ID_TP)).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
