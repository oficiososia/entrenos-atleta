import { createElement } from "react";
import { prerender } from "react-dom/static";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * La ficha de una actividad hecha (dirección A · Ficha, 23-dic-2026), de las
 * dos fuentes que quedan. Una sesión que solo llega por TrainingPeaks
 * (`tp-<uuid>`) trae el resumen y lo que el atleta anotó, y NADA más: ni hora,
 * ni streams, ni enlace a otra plataforma. La pantalla tiene que abrirla,
 * decir por qué no hay mapa ni gráficas y no ofrecer lo que no puede hacer.
 * Una de intervals.icu (`i…`) enlaza a intervals.icu y, si no tiene detalle
 * guardado, se lo pide a intervals.icu (y a nadie más).
 *
 * Y LA PRIVACIDAD: antes de leer nada se mira de quién es. De otra persona es
 * un 404 y no se lee nada (la vista con lo que Grupo comparte tiene su prueba
 * en `components/actividades/ficha/ajena.test.tsx`).
 *
 * Y EL ORDEN DE LAS LECTURAS (26-dic-2026): nada empieza antes de saber de quién
 * es, lo que no depende de otra cosa empieza a la vez, y el clima y los
 * segmentos se pintan cuando llegan sin parar (ni tumbar) lo demás.
 *
 * La actividad que se pinta sale del fundidor REAL (`resolverActividades`), no
 * de un objeto a mano: lo que la pantalla recibe es lo que la fusión produce.
 */

const { leerActividad, getIcuToken, traerDetalleIcu, notFound, redirect, leerDuenoDeLaActividad, leerAplausosDeLaFicha, leerNotasDeLasSesiones, cabeceras } =
  vi.hoisted(() => ({
    leerActividad: vi.fn(),
    getIcuToken: vi.fn(),
    traerDetalleIcu: vi.fn(),
    notFound: vi.fn(() => {
      throw new Error("NEXT_NOT_FOUND");
    }),
    redirect: vi.fn((to: string) => {
      throw new Error(`NEXT_REDIRECT ${to}`);
    }),
    leerDuenoDeLaActividad: vi.fn(),
    leerAplausosDeLaFicha: vi.fn(),
    leerNotasDeLasSesiones: vi.fn(),
    cabeceras: { referer: null as string | null },
  }));

vi.mock("next/navigation", () => ({ notFound, redirect, useRouter: () => ({ refresh() {}, replace() {} }) }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(cabeceras.referer ? { referer: cabeceras.referer, host: "nexo.test" } : { host: "nexo.test" }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "a1", body_weight_kg: 70, coach_id: "c1" })) }));
const { leerUmbralesDeLaFicha } = vi.hoisted(() => ({ leerUmbralesDeLaFicha: vi.fn(async (): Promise<unknown> => null) }));
vi.mock("@/lib/actividades/umbrales-de-la-ficha", () => ({ leerUmbralesDeLaFicha }));
vi.mock("@/lib/intervals-icu/rpc", () => ({ getIcuToken }));
vi.mock("@/lib/intervals-icu/detalle", () => ({ traerDetalleIcu }));
vi.mock("@/lib/actividades/leer", () => ({ leerActividad }));
vi.mock("@/lib/actividades/dueno", () => ({ leerDuenoDeLaActividad }));
vi.mock("@/lib/actividades/aplausos-de-la-ficha", () => ({ leerAplausosDeLaFicha }));
vi.mock("@/lib/athlete/nota-del-entrenador-queries", () => ({ leerNotasDeLasSesiones }));
// «Mis segmentos»: lo que la actividad tiene de ellos (por defecto, `null`: de ella no se crea ninguno) y la medición
// al traer su traza. Las tablas se sustituyen por una marca, como las demás piezas.
const { empezarSegmentosDeLaSesion, acabarSegmentos, detectarAlLlegar } = vi.hoisted(() => ({
  empezarSegmentosDeLaSesion: vi.fn(async (): Promise<unknown> => null),
  acabarSegmentos: vi.fn(async (): Promise<unknown> => null),
  detectarAlLlegar: vi.fn(async (): Promise<number> => 0),
}));
vi.mock("@/lib/segmentos/segmentos-queries", () => ({
  empezarSegmentosDeLaSesion,
  acabarSegmentos,
  segmentosSinLeer: (e: { actividadId: string; deporte: string }) => ({ actividadId: e.actividadId, deporte: e.deporte, pasos: null, subidas: [] }),
}));
vi.mock("@/lib/segmentos/al-llegar", () => ({ detectarAlLlegar }));
vi.mock("@/components/segmentos/segmentos-de-la-actividad", () => ({
  SegmentosDeLaActividad: ({ actividadId, datos }: { actividadId: string; datos: { pasos: unknown[] | null } }) =>
    createElement("div", { "data-pieza": "segmentos", "data-actividad": actividadId, "data-sin-leer": datos.pasos === null ? "" : undefined }),
  HuecoDeSegmentos: ({ previsto }: { previsto: { pasos: unknown[] } }) => createElement("div", { "data-hueco": "segmentos", "data-filas": previsto.pasos.length }),
}));
// Lo que tocaba (la sesión con la que casó): por defecto, ninguna.
const { fetchMyAssignments } = vi.hoisted(() => ({ fetchMyAssignments: vi.fn(async (): Promise<unknown[]> => []) }));
vi.mock("@/lib/athlete/queries", () => ({ fetchMyAssignments }));

// Las piezas con mapa, gráfica u hoja se sustituyen por una marca con su
// nombre: aquí se comprueba SI la pantalla las pone y con qué, no cómo se
// dibujan (eso lo miran las capturas).
vi.mock("@/components/actividades/ficha/mapa-con-cursor", () => ({
  MapaConCursor: ({ etiquetas }: { etiquetas: string[] }) => createElement("div", { "data-pieza": "mapa" }, etiquetas.join(" | ")),
}));
vi.mock("@/components/actividades/ficha/graficas", () => ({
  GraficasDeLaFicha: ({ conPotencia }: { conPotencia: boolean }) => createElement("div", { "data-pieza": "graficas", "data-potencia": String(conPotencia) }),
}));
vi.mock("@/components/actividades/ficha/menu", () => ({
  MenuDeLaFicha: ({ opciones, origen }: { opciones: { etiqueta: string; href: string }[]; origen: string | null }) =>
    createElement(
      "div",
      { "data-pieza": "menu", "data-origen": origen ?? "" },
      opciones.map((o) => createElement("a", { key: o.href, href: o.href }, o.etiqueta)),
    ),
}));
vi.mock("@/components/actividades/ficha/sensaciones", () => ({
  HojaDeSensaciones: ({ sesion, children }: { sesion: { id: string } | null; children: React.ReactNode }) =>
    createElement("div", { "data-pieza": "hoja", "data-sesion": sesion?.id ?? "" }, children),
  BotonDeSensaciones: ({ children }: { children: React.ReactNode }) => createElement("button", { "data-pieza": "abrir-hoja" }, children),
}));
// Lo reconstruido de la serie: aquí se finge (sus cuentas tienen sus propios tests).
const { leerDetalleYMarcas, climaDeLaActividad } = vi.hoisted(() => ({
  leerDetalleYMarcas: vi.fn(),
  climaDeLaActividad: vi.fn(async (): Promise<unknown> => null),
}));
vi.mock("@/lib/actividades/detalle-queries", () => ({ leerDetalleYMarcas }));
// Del clima se finge la lectura; si puede haberlo o no lo decide la regla de verdad (`puedeHaberClima`).
vi.mock("@/lib/actividades/clima-queries", async (original) => ({ ...(await original<typeof import("@/lib/actividades/clima-queries")>()), climaDeLaActividad }));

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

const pagina = (id: string, desde?: string) => ActivityDetailPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve({ desde }) });

/** El HTML, sin los comentarios con los que React marca los `<Suspense>`. */
const enTexto = async (html: ReadableStream) => (await new Response(html).text()).replace(/<!--.*?-->/g, "");

/** La ficha entera: espera a lo que llega después. Con el tope de tamaño quitado, cada cosa sale en su sitio. */
async function pintar(id: string, desde?: string) {
  const { prelude } = await prerender(await pagina(id, desde), { progressiveChunkSize: Infinity });
  return enTexto(prelude);
}

/** Lo que se ve ANTES de que llegue lo que se espera aparte: los huecos en su sitio. */
async function pintarSinEsperar(id: string) {
  const el = await pagina(id);
  const corte = new AbortController();
  const pintado = prerender(el, { signal: corte.signal, progressiveChunkSize: Infinity, onError: () => {} });
  await unRato();
  corte.abort();
  return enTexto((await pintado).prelude);
}

/** Deja correr todo lo que no esté esperando a otra cosa. */
const unRato = () => new Promise((r) => setTimeout(r, 5));

/** Una lectura que no contesta hasta que se le dice. */
function enEspera<T>() {
  let contestar!: (v: T) => void;
  let fallar!: (e: Error) => void;
  const promesa = new Promise<T>((si, no) => {
    contestar = si;
    fallar = no;
  });
  return { promesa, contestar, fallar };
}

/** La fila que da `leerDuenoDeLaActividad`. */
const duenoCon = (over: Record<string, unknown> = {}, athleteId = "a1") => ({
  ok: true,
  athleteId,
  fila: { athlete_id: athleteId, start_date_local: "2026-03-14T09:30:00", matched_assignment_id: null, ...over },
});

type Reconstruido = { detalle: unknown; marcas: unknown; clima: unknown };
/** Lo que sale de la serie; con clima, la salida trae dónde y cuándo empezó (si no, no se pide). */
const enDosPartes = ({ clima, ...resto }: Reconstruido) => ({
  ...resto,
  paraElClima: { actividadId: ID_ICU, athleteId: "a1", salida: clima ? { instante: "2026-03-14T08:30:00Z", lat: 42.46, lng: -2.45 } : null, enInterior: false },
});
const NADA: Reconstruido = { detalle: null, marcas: { distancia: [], potencia: [] }, clima: null };
function reconstruir(r: Reconstruido) {
  leerDetalleYMarcas.mockResolvedValue(enDosPartes(r));
  climaDeLaActividad.mockResolvedValue(r.clima);
}

/** La actividad ya fundida por el fundidor real, tal como la entrega `leerActividad`. */
function devolver(icu: FilaIntervals[], tp: FilaTp[], id: string) {
  const actividad = resolverActividades(icu, tp).find((a) => a.id === id || a.trainingpeaks_id === id) ?? null;
  leerActividad.mockResolvedValue({ ok: true, actividad });
  return actividad;
}

/** Una serie corta con potencia, pulso y altitud (un punto por segundo). */
const serie = (n = 120) => ({
  bucket_s: 1,
  sampled_at_s: Array.from({ length: n }, (_, i) => i),
  watts: Array.from({ length: n }, (_, i) => 180 + (i % 30)),
  heartrate: Array.from({ length: n }, (_, i) => 130 + (i % 20)),
  altitude: Array.from({ length: n }, (_, i) => 400 + i / 10),
  velocity_smooth: Array.from({ length: n }, () => 8),
});

const sesion = (over: Record<string, unknown> = {}) => ({
  id: "s1",
  scheduled_date: "2026-03-14",
  status: "completed",
  title: "Fondo largo",
  tipo: null,
  structure: null,
  planned: { duration_s: 12000, distance_m: 0 },
  planned_tss: null,
  athlete_rpe: null,
  athlete_feeling: null,
  athlete_feedback: null,
  actividades_emparejadas: [{ activity: { id: ID_TP } }],
  compliance: { kind: "ok", pct: 90, basis: "duration" },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  cabeceras.referer = null;
  // Sin permiso de intervals.icu: no hay de dónde traer el detalle que falta.
  getIcuToken.mockResolvedValue(null);
  // Por defecto, la actividad es de quien la abre.
  leerDuenoDeLaActividad.mockResolvedValue(duenoCon());
  leerAplausosDeLaFicha.mockResolvedValue(null);
  leerNotasDeLasSesiones.mockResolvedValue(new Map());
  leerUmbralesDeLaFicha.mockResolvedValue(null);
  empezarSegmentosDeLaSesion.mockResolvedValue(null);
  reconstruir(NADA);
});

describe("de quién es la actividad", () => {
  /** Ni una lectura más: tampoco las que ahora empiezan a la vez que la actividad. */
  const nadaMasLeido = () => {
    for (const lectura of [
      leerActividad,
      fetchMyAssignments,
      leerUmbralesDeLaFicha,
      leerNotasDeLasSesiones,
      leerAplausosDeLaFicha,
      leerDetalleYMarcas,
      climaDeLaActividad,
      empezarSegmentosDeLaSesion,
      acabarSegmentos,
      getIcuToken,
    ]) {
      expect(lectura).not.toHaveBeenCalled();
    }
  };

  it("mientras no se sabe de quién es, no empieza ninguna otra lectura", async () => {
    const dueno = enEspera<unknown>();
    leerDuenoDeLaActividad.mockReturnValue(dueno.promesa);
    devolver([filaIcu()], [], ID_ICU);

    const pintada = pintar(ID_ICU);
    await unRato();
    expect(leerDuenoDeLaActividad).toHaveBeenCalledTimes(1);
    nadaMasLeido();

    dueno.contestar(duenoCon());
    expect(await pintada).toContain("Fondo con rampas");
  });

  it("la propia se lee con su detalle", async () => {
    devolver([filaIcu()], [], ID_ICU);

    await pintar(ID_ICU);

    expect(leerDuenoDeLaActividad).toHaveBeenCalledWith(expect.anything(), ID_ICU);
    expect(leerActividad).toHaveBeenCalledWith(expect.anything(), ID_ICU, expect.objectContaining({ completa: true, detalle: expect.arrayContaining(["streams", "laps"]) }));
  });

  it("la de otra persona es un 404 y de ella no se lee nada, aunque la base la deje ver (un entrenador que también es atleta)", async () => {
    leerDuenoDeLaActividad.mockResolvedValue(duenoCon({ matched_assignment_id: "s-de-otro" }, "otro"));
    devolver([filaIcu({ athlete_id: "otro", name: "Vuelta por mi barrio", average_heartrate: 141, average_watts: 198 } as never)], [], ID_ICU);

    await expect(pintar(ID_ICU)).rejects.toThrow("NEXT_NOT_FOUND");

    // Ni el resumen ni el detalle: después de saber de quién es, nada.
    nadaMasLeido();
  });

  it("si la base no deja verla (o no existe), es un 404 y no se lee nada más", async () => {
    leerDuenoDeLaActividad.mockResolvedValue({ ok: true, athleteId: null });

    await expect(pintar(ID_ICU)).rejects.toThrow("NEXT_NOT_FOUND");
    nadaMasLeido();
  });

  it("si no se puede saber de quién es, falla (error.tsx) en vez de enseñarla", async () => {
    leerDuenoDeLaActividad.mockResolvedValue({ ok: false, error: "boom" });

    await expect(pintar(ID_ICU)).rejects.toThrow("No hemos podido cargar esta actividad.");
    nadaMasLeido();
  });
});

describe("ficha de una actividad que solo llega por TrainingPeaks", () => {
  it("abre, pide la actividad por ese id y dice de dónde vino", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(notFound).not.toHaveBeenCalled();
    expect(leerActividad).toHaveBeenCalledWith(expect.anything(), ID_TP, expect.anything());
    expect(out).toContain("Fondo con rampas");
    expect(out).toContain('data-origen="TrainingPeaks"');
  });

  it("enseña el día y NO una hora (la medianoche del día no es una hora)", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).toContain("Sábado 14 de marzo<");
    expect(out).not.toMatch(/14 de marzo, \d/);
  });

  it("enseña el RPE y los dos comentarios, y dice que vienen de TrainingPeaks", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).toContain("Cómo te ha ido");
    expect(out).toContain("7 de 10");
    expect(out).toContain("Las piernas respondieron hasta el final.");
    expect(out).toContain("Apuntado en TrainingPeaks");
    expect(out).toContain("Bien. Mañana descanso total.");
    expect(out).toContain("Responder a tu entrenador");
  });

  it("dice por qué no hay mapa ni gráficas en vez de dejar el hueco, y no pone ninguna pieza gráfica", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).toContain("Sin recorrido");
    expect(out).toContain("TrainingPeaks solo envía el resumen");
    for (const pieza of ["graficas", "recorrido", "mapa"]) {
      expect(out).not.toContain(`data-pieza="${pieza}"`);
    }
    expect(out).not.toContain("Tiempo en zonas");
  });

  it("no enlaza a otra plataforma ni intenta traer el detalle: no hay de dónde", async () => {
    devolver([], [filaTp()], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).not.toContain("Ver en intervals.icu");
    expect(getIcuToken).not.toHaveBeenCalled();
    expect(traerDetalleIcu).not.toHaveBeenCalled();
  });

  it("sin RPE, sensación ni comentarios no pinta esas secciones ni la barra de acción", async () => {
    devolver([], [filaTp({ rpe: null, sensacion: null, comentario_atleta: null, comentario_entrenador: null })], ID_TP);

    const out = await pintar(ID_TP);

    expect(out).not.toContain("Cómo te ha ido");
    expect(out).not.toContain("Responder a");
    expect(out).not.toContain("data-barra-de-accion");
    expect(out).toContain("Sin recorrido");
  });
});

describe("ficha de una actividad de intervals.icu", () => {
  it("con su hora, el enlace a intervals.icu y ningún botón de otra plataforma", async () => {
    devolver([filaIcu()], [], ID_ICU);

    const out = await pintar(ID_ICU);

    expect(out).toContain('data-origen="intervals.icu (Garmin)"');
    expect(out).toContain("14 de marzo, 9:30");
    expect(out).toContain("Ver en intervals.icu");
    expect(out).toContain(`https://intervals.icu/activities/${ID_ICU}`);
    expect(out).not.toContain("Re-sincronizar");
    expect(out).not.toMatch(/strava/i);
  });

  it("subida a mano (.FIT) sin recorrido: dice qué hacer, no hay mapa y no enlaza a intervals.icu", async () => {
    devolver([filaIcu({ source: "NEXO_FIT" })], [], ID_ICU);

    const out = await pintar(ID_ICU);

    expect(out).toContain("Sin recorrido");
    expect(out).toContain("vuelve a subir el .FIT original");
    expect(out).not.toContain('data-pieza="mapa"');
    expect(out).not.toContain("Ver en intervals.icu");
  });

  it("un deporte de un triatlón: enseña los demás, con su enlace y sus transiciones", async () => {
    const tramo = (id: string, type: string, hora: string, s: number) => filaIcu({ id, type, start_date_local: `2026-03-14T${hora}+00:00`, moving_time_s: s, elapsed_time_s: s });
    const filas = [tramo("i1", "OpenWaterSwim", "10:00:00", 300), tramo(ID_ICU, "Ride", "10:06:35", 720), tramo("i3", "Run", "10:19:35", 480)];
    const todas = resolverActividades(filas, []);
    leerActividad.mockResolvedValue({ ok: true, actividad: todas.find((a) => a.id === ID_ICU), delDia: todas });

    const out = await pintar(ID_ICU);

    expect(out).toContain("Triatlón");
    expect(out).toContain('href="/actividades/i1"');
    expect(out).toContain('href="/actividades/i3"');
    expect(out).toContain("Transición 1: 1:35 min");
    expect(out).toMatch(/aria-current="page"/);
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
    leerDuenoDeLaActividad.mockResolvedValue(duenoCon());
    devolver([filaIcu({ detalle: { streams: { sampled_at_s: [0, 1], bucket_s: 1 } } } as never)], [], ID_ICU);
    await pintar(ID_ICU);
    expect(traerDetalleIcu).not.toHaveBeenCalled();
    expect(detectarAlLlegar).not.toHaveBeenCalled();
  });

  it("con TrainingPeaks del mismo día: los comentarios de allí, la hora de intervals.icu; sin aviso de TrainingPeaks", async () => {
    devolver([filaIcu()], [filaTp()], ID_ICU);

    const out = await pintar(ID_ICU);

    expect(out).toContain('data-origen="intervals.icu (Garmin) + TrainingPeaks"');
    expect(out).toContain("Las piernas respondieron hasta el final.");
    expect(out).toContain("14 de marzo, 9:30");
    expect(out).not.toContain("TrainingPeaks solo envía el resumen");
  });

  it("pedida por el id de TrainingPeaks, redirige al id de intervals.icu: la actividad es una", async () => {
    devolver([filaIcu()], [filaTp()], ID_TP);

    await expect(pintar(ID_TP)).rejects.toThrow(`NEXT_REDIRECT /actividades/${ID_ICU}`);
  });
});

describe("las gráficas y las zonas", () => {
  it("con potencia: las gráficas la llevan, y las zonas escriben su «Z4» (el color no va solo)", async () => {
    const zonas = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `Z${i + 1}`, min: i * 10, max: i * 10 + 9, time: 60 * (i + 1) }));
    devolver(
      [filaIcu({ average_watts: 198, detalle: { streams: serie(), hr_zone_buckets: zonas(5), power_zone_buckets: zonas(7) } } as never)],
      [],
      ID_ICU,
    );

    const out = await pintar(ID_ICU);

    expect(out).toContain('data-pieza="graficas" data-potencia="true"');
    expect(out).toContain("Tiempo en zonas");
    expect(out).toMatch(/<b[^>]*>Z4<\/b>/);
    // Con las dos medidas, el selector de cuál se ve.
    expect(out).toContain("Potencia");
    expect(out).toContain("Pulso");
  });

  it("sin potencia: las gráficas van sin ella y no hay selector de zonas", async () => {
    const zonas = Array.from({ length: 5 }, (_, i) => ({ id: `Z${i + 1}`, min: i, max: i + 1, time: 120 }));
    const s = serie();
    devolver([filaIcu({ type: "Run", detalle: { streams: { ...s, watts: undefined }, hr_zone_buckets: zonas } } as never)], [], ID_ICU);

    const out = await pintar(ID_ICU);

    expect(out).toContain('data-pieza="graficas" data-potencia="false"');
    expect(out).toContain("Tiempo en zonas");
    expect(out).not.toContain('role="tablist"');
  });

  it("sin nada que dibujar en el gimnasio, no hay sección de gráficas", async () => {
    devolver([filaIcu({ type: "WeightTraining", detalle: { streams: { bucket_s: 1, sampled_at_s: [0, 1, 2], velocity_smooth: [0.3, 0.3, 0.3] } } } as never)], [], ID_ICU);
    expect(await pintar(ID_ICU)).not.toContain('data-pieza="graficas"');
  });

  it("una salida de 5 horas no manda al navegador más de 360 puntos por serie", async () => {
    const { reducirSeries } = await import("@/lib/actividades/ficha");
    const larga = reducirSeries(serie(5 * 3600) as never);
    expect(larga?.t.length).toBeLessThanOrEqual(360);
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
  const tramo = (n: number) => ({ n, desde_m: null, distancia_m: 1000, tiempo_s: 240 + n, velocidad_ms: 4, fc: 150, vatios: null, cadencia: null, desnivel_m: null, subida_m: null });

  it("con GPS va tras las cifras, con la distancia en su chip, y antes de las secciones", async () => {
    devolver([filaIcu()], [], ID_ICU);
    reconstruir({ detalle: detalle(), marcas: { distancia: [], potencia: [] }, clima: null });

    const out = await pintar(ID_ICU);

    expect(out).toContain('data-pieza="mapa"');
    expect(out).not.toContain("Sin recorrido");
    expect(out.indexOf('data-pieza="mapa"')).toBeGreaterThan(out.indexOf("Fondo con rampas"));
    expect(out.indexOf('data-pieza="mapa"')).toBeGreaterThan(out.indexOf("Distancia"));
    expect(out).toMatch(/data-pieza="mapa">82[,.]/);
  });

  it("40 vueltas: salen las 12 primeras y un botón que enseña el resto", async () => {
    devolver([filaIcu({ type: "Run" })], [], ID_ICU);
    const vueltas = Array.from({ length: 40 }, (_, i) => tramo(i + 1));
    reconstruir({ detalle: detalle({ vueltas }), marcas: { distancia: [], potencia: [] }, clima: null });

    const out = await pintar(ID_ICU);

    expect(out).toContain("Vuelta 12");
    expect(out).not.toContain("Vuelta 13<");
    expect(out).toContain("Ver las 40 (28 más)");
  });

  it("sin marcas, clima ni largos, no hay ni «Tus mejores» ni «El tiempo que hizo» ni «Más de esta salida»", async () => {
    devolver([filaIcu()], [], ID_ICU);
    reconstruir({ detalle: detalle(), marcas: { distancia: [], potencia: [] }, clima: null });

    const out = await pintar(ID_ICU);

    expect(out).not.toContain("Tus mejores de esta salida");
    expect(out).not.toContain("El tiempo que hizo");
    expect(out).not.toContain("Más de esta salida");
  });

  it("las mejores marcas y el clima van al final en el idioma de la ficha: filas, títulos en minúsculas y ninguna tabla vieja", async () => {
    devolver([filaIcu()], [], ID_ICU);
    reconstruir({
      detalle: detalle(),
      marcas: {
        distancia: [],
        potencia: [
          { clave: 5, valor: 356 },
          { clave: 300, valor: 234 },
        ],
      },
      clima: {
        v: 1,
        hora: "2026-03-14T06:00",
        lat: 42.46,
        lng: -2.45,
        temperaturaC: 6.2,
        humedadPct: 78.4,
        puntoRocioC: 2,
        vientoKmh: 9.3,
        vientoDirGrados: 315,
        rachaKmh: 18,
        nubosidadPct: 40,
        wbgtC: 5.1,
        wbgtConfianza: "alta",
        api: "archive",
        capturadoEn: "2026-03-15T00:00:00Z",
      },
    } as never);

    const out = await pintar(ID_ICU);

    // Las marcas: «5 s» y «356 W» en una fila, sin cabecera de tabla.
    expect(out).toContain("Tus mejores de esta salida");
    expect(out).toMatch(/<dt>5 s<\/dt><dd><b>356\sW<\/b><\/dd>/);
    expect(out).toMatch(/<dt>5 min<\/dt><dd><b>234\sW<\/b><\/dd>/);
    expect(out).not.toMatch(/Duración<|MEJORES MARCAS|Mejores marcas/);
    // Sin copia de los picos que leer (el cliente de la prueba no la tiene), nadie es récord.
    expect(out).not.toContain("Récord");

    // El clima: tres cifras, lo demás en filas y el crédito al pie.
    expect(out).toContain("El tiempo que hizo");
    expect(out).toMatch(/Temperatura<\/dt><dd><b>6<\/b><em>°C<\/em>/);
    expect(out).toMatch(/Viento del <abbr title="noroeste">NO<\/abbr><\/dt><dd><b>9<\/b><em>km\/h<\/em>/);
    expect(out).toMatch(/Humedad<\/dt><dd><b>78<\/b><em>%<\/em>/);
    expect(out).toMatch(/Índice de calor \(WBGT\)<\/dt><dd><b>5,1 °C<\/b>/);
    expect(out).toMatch(/Rachas de viento<\/dt><dd><b>18 km\/h<\/b>/);
    expect(out).toMatch(/Nubes<\/dt><dd><b>40 %<\/b>/);
    expect(out).toContain("Dato de las 7:00.");
    expect(out).toContain('href="https://open-meteo.com/"');
    expect(out).not.toMatch(/>Clima<|WBGT<\/dt>|uppercase/);

    // Y van después de lo de la maqueta.
    expect(out.indexOf("Tus mejores de esta salida")).toBeGreaterThan(out.indexOf("Cómo te ha ido"));
    expect(out.indexOf("El tiempo que hizo")).toBeGreaterThan(out.indexOf("Tus mejores de esta salida"));
  });

  it("los largos de la piscina salen con la tabla de la ficha, con sus descansos y sus brazadas", async () => {
    devolver([filaIcu({ type: "Swim" })], [], ID_ICU);
    const largo = (n: number | null, over: Record<string, unknown> = {}) => ({ n, descanso: n == null, tiempo_s: 28, distancia_m: n == null ? null : 25, brazadas: n == null ? null : 18, estilo: n == null ? null : "Libre", ritmo_100m_s: n == null ? null : 112, swolf: null, ...over });
    reconstruir({
      detalle: detalle({ traza: null, largos: [largo(1), largo(2), largo(null, { tiempo_s: 20 }), largo(3)], piscina_m: 25 }),
      marcas: { distancia: [], potencia: [] },
      clima: null,
    } as never);

    const out = await pintar(ID_ICU);

    expect(out).toContain("Largos");
    expect(out).toContain("3 × 25 m");
    expect(out).toContain("Largo 1, libre");
    expect(out).toContain("Descanso");
    expect(out).toContain("Brazadas");
    expect(out).toContain("1:52");
  });

  it("«Crear segmento» sale en los «…» solo si la salida tiene un recorrido del que crearlo, y lleva su id", async () => {
    devolver([filaIcu()], [], ID_ICU);
    reconstruir({ detalle: detalle(), marcas: { distancia: [], potencia: [] }, clima: null });
    expect(await pintar(ID_ICU)).not.toContain("Crear segmento");
    expect(empezarSegmentosDeLaSesion).toHaveBeenCalledWith(expect.objectContaining({ intervals_id: ID_ICU, trainingpeaks_id: null, sport_type: "Ride" }));

    empezarSegmentosDeLaSesion.mockResolvedValueOnce({ acabado: true, actividadId: ID_ICU, datos: { actividadId: ID_ICU, deporte: "bici", pasos: [], subidas: [] } });
    const out = await pintar(ID_ICU);
    expect(out).toContain("Crear segmento");
    expect(out).toContain(`href="/rutas/segmentos/nuevo?actividad=${ID_ICU}"`);
    // Sin segmentos por los que pasara ni subidas que proponer, no hay tablas.
    expect(out).not.toContain('data-pieza="segmentos"');
  });

  it("los segmentos por los que pasó y las subidas que se proponen van al final", async () => {
    devolver([filaIcu()], [], ID_ICU);
    reconstruir({ detalle: detalle(), marcas: { distancia: [], potencia: [] }, clima: null });
    const subida = { desdeM: 2000, hastaM: 3800, largoM: 1800, pendientePct: 6.5, subidaM: 117, duracionS: 462, potenciaW: 262, velocidadMs: 3.9 };

    empezarSegmentosDeLaSesion.mockResolvedValueOnce({ acabado: true, actividadId: ID_ICU, datos: { actividadId: ID_ICU, deporte: "bici", pasos: [], subidas: [subida] } });
    let out = await pintar(ID_ICU);
    expect(out).toContain(`data-pieza="segmentos" data-actividad="${ID_ICU}"`);

    // Si los pasos no se pudieron leer, la pieza sale igual (es ella la que lo dice).
    empezarSegmentosDeLaSesion.mockResolvedValueOnce({ acabado: true, actividadId: ID_ICU, datos: { actividadId: ID_ICU, deporte: "bici", pasos: null, subidas: [] } });
    out = await pintar(ID_ICU);
    expect(out).toContain('data-pieza="segmentos"');
  });

  it("fuerza: su icono, su pulso y nada de recorrido, distancia ni velocidad, aunque el reloj las traiga", async () => {
    const fuerza = { type: "WeightTraining", name: "Fuerza de piernas", moving_time_s: 3000, distance_m: 900, average_speed_ms: 0.3, average_heartrate: 104, has_heartrate: true };
    const vueltas = [1, 2].map((n) => ({ n, tiempo_s: 1500, distancia_m: 450, velocidad_ms: 0.3, vatios: null, fc: 104 }));
    devolver([filaIcu({ ...fuerza, detalle: { streams: { ...serie(), watts: undefined } } } as never)], [], ID_ICU);
    reconstruir({ detalle: detalle({ vueltas }), marcas: { distancia: [], potencia: [] }, clima: null });

    const out = await pintar(ID_ICU);

    expect(out).toContain('data-pieza="graficas"');
    expect(out).toContain("Pulso");
    expect(out).toContain("Vueltas");
    for (const sobra of ["Sin recorrido", 'data-pieza="mapa"', "Distancia", "Velocidad", "Ritmo", "km/h"]) expect(out).not.toContain(sobra);
    expect(out).not.toContain("lucide-activity");
  });

  it("sin GPS no hay mapa: lo dice, y no busca segmentos", async () => {
    devolver([filaIcu()], [], ID_ICU);
    reconstruir({ detalle: detalle({ traza: null }), marcas: { distancia: [], potencia: [] }, clima: null });

    const out = await pintar(ID_ICU);

    expect(out).not.toContain('data-pieza="mapa"');
    expect(out).toContain("Sin recorrido");
    expect(empezarSegmentosDeLaSesion).not.toHaveBeenCalled();
  });
});

describe("lo que tocaba", () => {
  it("si casó con una sesión del día, la nombra, compara con lo prescrito y lleva a ese día", async () => {
    devolver([], [filaTp()], ID_TP);
    fetchMyAssignments.mockResolvedValueOnce([sesion()]);

    const out = await pintar(ID_TP);

    expect(fetchMyAssignments).toHaveBeenCalledWith({ from: "2026-03-14", to: "2026-03-14" });
    expect(out).toContain("Lo que tocaba");
    expect(out).toContain("Fondo largo");
    // 10 800 s hechos de 12 000 prescritos: dentro del ±10 %. Sin distancia en el plan, no se compara.
    expect(out).toContain("3:20:00");
    expect(out).toContain("3:00:00");
    expect(out).toContain("dentro del plan");
    expect(out).not.toContain(">Distancia</th>");
    // A ESA sesión del día, no a la primera (`lib/detalle-sesion/enlace.ts`).
    expect(out).toContain('href="/calendario/dia/2026-03-14?sesion=s1"');
    // El estado, con su palabra.
    expect(out).toContain("Cumplido");
  });

  it("sin sesión con la que casar, no hay tarjeta ni dónde apuntar cómo fue", async () => {
    devolver([], [filaTp({ rpe: null, sensacion: null, comentario_atleta: null, comentario_entrenador: null })], ID_TP);
    const out = await pintar(ID_TP);
    expect(out).not.toContain("Lo que tocaba");
    expect(out).toContain('data-pieza="hoja" data-sesion=""');
    expect(out).not.toContain('data-pieza="abrir-hoja"');
    // Y lo dice: ese día no había plan (la misma lectura lo sabe).
    expect(out).toContain("Sin plan");
    expect(out).toContain("Sin plan para este día.");
  });

  it("si ese día había plan pero no casó con él, no dice que no había", async () => {
    devolver([], [filaTp()], ID_TP);
    fetchMyAssignments.mockResolvedValueOnce([sesion({ actividades_emparejadas: [] })]);
    const out = await pintar(ID_TP);
    expect(out).not.toContain("Lo que tocaba");
    expect(out).not.toContain("Sin plan para este día.");
    expect(out).toContain("No está unida a ninguna sesión.");
  });

  it("casada y sin contar cómo fue: la acción es contarlo, y se guarda en esa sesión", async () => {
    devolver([], [filaTp({ rpe: null, sensacion: null, comentario_atleta: null, comentario_entrenador: null })], ID_TP);
    fetchMyAssignments.mockResolvedValueOnce([sesion()]);

    const out = await pintar(ID_TP);

    expect(out).toContain('data-pieza="hoja" data-sesion="s1"');
    expect(out).toContain("Contar cómo te ha ido");
    expect(out).toContain("data-barra-de-accion");
  });

  it("lo que el atleta apuntó en Nexo gana a lo de TrainingPeaks, y el comentario del entrenador lleva su nombre", async () => {
    devolver([], [filaTp()], ID_TP);
    fetchMyAssignments.mockResolvedValueOnce([sesion({ athlete_rpe: 6, athlete_feeling: "good", athlete_feedback: "Bien de piernas." })]);
    leerNotasDeLasSesiones.mockResolvedValue(new Map([["s1", { nombre: "Borja Ruiz", iniciales: "BR", texto: "Muy bien llevadas.", cuando: "hace 2 h" }]]));

    const out = await pintar(ID_TP);

    expect(leerNotasDeLasSesiones).toHaveBeenCalledWith("a1", "c1", ["s1"]);
    expect(out).toContain("6 de 10");
    expect(out).toContain("Bien de piernas.");
    expect(out).not.toContain("Apuntado en TrainingPeaks");
    expect(out).toContain("Muy bien llevadas.");
    expect(out).toContain("Responder a Borja");
    expect(out).toContain("Editar");
  });
});

describe("los aplausos del grupo", () => {
  it("se piden por el ítem del feed: la sesión si casó, la actividad de intervals.icu si no, y nada si solo es de TrainingPeaks", async () => {
    devolver([], [filaTp()], ID_TP);
    await pintar(ID_TP);
    expect(leerAplausosDeLaFicha).toHaveBeenLastCalledWith(expect.anything(), null);

    devolver([filaIcu()], [], ID_ICU);
    await pintar(ID_ICU);
    expect(leerAplausosDeLaFicha).toHaveBeenLastCalledWith(expect.anything(), { tipo: "actividad", id: ID_ICU });

    devolver([], [filaTp()], ID_TP);
    fetchMyAssignments.mockResolvedValueOnce([sesion()]);
    await pintar(ID_TP);
    expect(leerAplausosDeLaFicha).toHaveBeenLastCalledWith(expect.anything(), { tipo: "sesion", id: "s1" });
  });

  it("sin respuesta de la base no hay sección; con ella, los nombres y cuántos más", async () => {
    devolver([filaIcu()], [], ID_ICU);
    expect(await pintar(ID_ICU)).not.toContain("Aplausos del grupo");

    leerAplausosDeLaFicha.mockResolvedValue({ n: 7, nombres: ["Lucía", "Íñigo"] });
    const out = await pintar(ID_ICU);
    expect(out).toContain("Aplausos del grupo");
    expect(out).toContain("Lucía, Íñigo");
    expect(out).toContain("y 5 más han aplaudido");
  });

  it("un número sin nombres: la sección sin caras, con el número; el rechazo de la base (sin respuesta) no deja ni rastro", async () => {
    devolver([filaIcu()], [], ID_ICU);
    leerAplausosDeLaFicha.mockResolvedValue({ n: 3, nombres: [] });
    const out = await pintar(ID_ICU);
    expect(out).toContain("Aplausos del grupo");
    expect(out).toContain("3 personas del grupo han aplaudido");
    expect(out).not.toMatch(/class="[^"]*caras/);

    // El 42501 llega aquí como «sin aplausos»: ni sección ni mensaje de error.
    leerAplausosDeLaFicha.mockResolvedValue(null);
    const sin = await pintar(ID_ICU);
    expect(sin).not.toContain("Aplausos del grupo");
    expect(sin).not.toMatch(/han? aplaudido|42501|permission denied/i);
  });
});

describe("el orden de las lecturas", () => {
  const CLIMA = {
    v: 1, hora: "2026-03-14T06:00", lat: 42.46, lng: -2.45, temperaturaC: 6.2, humedadPct: 78.4, puntoRocioC: 2, vientoKmh: 9.3,
    vientoDirGrados: 315, rachaKmh: 18, nubosidadPct: 40, wbgtC: 5.1, wbgtConfianza: "alta", api: "archive", capturadoEn: "2026-03-15T00:00:00Z",
  };
  const CON_TRAZA = {
    v: 1, salida: null, traza: "_p~iF~ps|U_ulLnnqC_mqNvxq`@", altitud: null, parciales: null, vueltas: null, largos: null, piscina_m: null,
  };
  const SIN_MARCAS = { distancia: [], potencia: [] };
  const A_MEDIAS = {
    acabado: false,
    actividadId: ID_ICU,
    deporte: "bici",
    previsto: { pasos: [{ id: "p1" }, { id: "p2" }], subidas: [] },
    falta: {},
  };
  const nota = (texto: string) => ({ nombre: "Borja Ruiz", iniciales: "BR", texto, cuando: "hace 2 h" });

  it("la actividad, el plan, los umbrales, la nota y los aplausos empiezan sin esperarse", async () => {
    leerDuenoDeLaActividad.mockResolvedValue(duenoCon({ matched_assignment_id: "s1" }));
    const actividad = devolver([filaIcu()], [], ID_ICU);
    const esperas = [leerActividad, fetchMyAssignments, leerUmbralesDeLaFicha, leerNotasDeLasSesiones, leerAplausosDeLaFicha].map((lectura) => {
      const e = enEspera<unknown>();
      lectura.mockReturnValueOnce(e.promesa as never);
      return { lectura, ...e };
    });

    const pintada = pintar(ID_ICU);
    await unRato();
    // Ninguna ha contestado todavía y ya están todas pedidas.
    for (const { lectura } of esperas) expect(lectura).toHaveBeenCalledTimes(1);

    const [a, plan, umbrales, notas, aplausos] = esperas;
    a.contestar({ ok: true, actividad });
    plan.contestar([sesion({ actividades_emparejadas: [{ activity: { id: ID_ICU } }] })]);
    umbrales.contestar(null);
    notas.contestar(new Map([["s1", nota("Muy bien llevadas.")]]));
    aplausos.contestar({ n: 2, nombres: ["Lucía", "Íñigo"] });

    const out = await pintada;
    expect(out).toContain("Fondo largo");
    expect(out).toContain("Muy bien llevadas.");
    expect(out).toContain("Lucía");
    // Lo pedido por adelantado sirve: no se pide otra vez.
    for (const { lectura } of esperas) expect(lectura).toHaveBeenCalledTimes(1);
    expect(leerNotasDeLasSesiones).toHaveBeenCalledWith("a1", "c1", ["s1"]);
    expect(leerAplausosDeLaFicha).toHaveBeenCalledWith(expect.anything(), { tipo: "sesion", id: "s1" });
  });

  it("si la sesión que decía la fila no es la del plan, su nota y sus aplausos no se enseñan: se piden los de la buena", async () => {
    leerDuenoDeLaActividad.mockResolvedValue(duenoCon({ matched_assignment_id: "vieja" }));
    devolver([filaIcu()], [], ID_ICU);
    fetchMyAssignments.mockResolvedValueOnce([sesion({ id: "s2", actividades_emparejadas: [{ activity: { id: ID_ICU } }] })]);
    leerNotasDeLasSesiones.mockImplementation(async (_a, _c, [sesionId]: string[]) => new Map([[sesionId, nota(`Nota de ${sesionId}.`)]]));
    leerAplausosDeLaFicha.mockImplementation(async (_s, item: { id: string }) => ({ n: 1, nombres: [`De-${item.id}`] }));

    const out = await pintar(ID_ICU);

    expect(out).toContain("Nota de s2.");
    expect(out).toContain("De-s2");
    expect(out).not.toContain("Nota de vieja.");
    expect(out).not.toContain("De-vieja");
  });

  it("si al final no casó con ninguna, tampoco: sin nota y con los aplausos de la actividad", async () => {
    leerDuenoDeLaActividad.mockResolvedValue(duenoCon({ matched_assignment_id: "vieja" }));
    devolver([filaIcu()], [], ID_ICU);
    leerNotasDeLasSesiones.mockResolvedValue(new Map([["vieja", nota("Nota de vieja.")]]));
    leerAplausosDeLaFicha.mockImplementation(async (_s, item: { id: string }) => ({ n: 1, nombres: [`De-${item.id}`] }));

    const out = await pintar(ID_ICU);

    expect(out).not.toContain("Nota de vieja.");
    expect(out).toContain(`De-${ID_ICU}`);
    expect(out).not.toContain("De-vieja");
  });

  it("con el detalle guardado la actividad se lee UNA vez, con la fila que ya se tenía; si hay que traerlo, dos", async () => {
    devolver([filaIcu({ detalle: { streams: serie() } } as never)], [], ID_ICU);
    await pintar(ID_ICU);
    expect(leerActividad).toHaveBeenCalledTimes(1);
    expect(leerActividad).toHaveBeenCalledWith(expect.anything(), ID_ICU, expect.objectContaining({ conocida: duenoCon().fila }));

    leerActividad.mockClear();
    devolver([filaIcu()], [], ID_ICU);
    getIcuToken.mockResolvedValue("tok");
    traerDetalleIcu.mockResolvedValue({ ok: true });
    await pintar(ID_ICU);
    expect(leerActividad).toHaveBeenCalledTimes(2);
  });

  it("la redirección a la gemela gana aunque otra lectura falle antes, y no se pide nada a intervals.icu", async () => {
    devolver([filaIcu()], [filaTp()], ID_TP);
    const lectura = await leerActividad();
    leerActividad.mockImplementation(async () => {
      await unRato();
      return lectura;
    });
    fetchMyAssignments.mockRejectedValueOnce(new Error("plan"));
    leerUmbralesDeLaFicha.mockRejectedValueOnce(new Error("umbrales"));

    await expect(pintar(ID_TP)).rejects.toThrow(`NEXT_REDIRECT /actividades/${ID_ICU}`);
    expect(getIcuToken).not.toHaveBeenCalled();
  });

  it("un clima lento no retiene la ficha: su sitio, sin datos, y lo demás ya pintado", async () => {
    devolver([filaIcu({ description: "Con viento de cara." } as never)], [], ID_ICU);
    reconstruir({ detalle: null, marcas: SIN_MARCAS, clima: CLIMA });
    climaDeLaActividad.mockReturnValue(enEspera<unknown>().promesa);

    const out = await pintarSinEsperar(ID_ICU);

    expect(out).toContain("Fondo con rampas");
    expect(out).toContain("Con viento de cara.");
    expect(out).toContain('data-hueco="tiempo" aria-busy="true"');
    expect(out).not.toContain('data-pieza="tiempo"');
    expect(out).not.toContain('href="https://open-meteo.com/"');
  });

  it("sin dónde ni cuándo no hay clima que esperar: ni hueco ni lectura", async () => {
    devolver([filaIcu()], [], ID_ICU);
    const out = await pintarSinEsperar(ID_ICU);
    expect(out).not.toContain("El tiempo que hizo");
    expect(climaDeLaActividad).not.toHaveBeenCalled();
  });

  it("unos segmentos lentos tampoco: su sitio con tantas filas como pasos, y «Crear segmento» ya en los «…»", async () => {
    devolver([filaIcu()], [], ID_ICU);
    reconstruir({ detalle: CON_TRAZA, marcas: SIN_MARCAS, clima: null });
    empezarSegmentosDeLaSesion.mockResolvedValue(A_MEDIAS);
    acabarSegmentos.mockReturnValue(enEspera<unknown>().promesa);

    const lento = await pintarSinEsperar(ID_ICU);
    expect(lento).toContain('data-pieza="mapa"');
    expect(lento).toContain("Más de esta salida");
    expect(lento).toContain('data-hueco="segmentos" data-filas="2"');
    expect(lento).toContain("Crear segmento");

    // Al llegar ocupan ese sitio; si no hay ninguno que enseñar, la sección se va entera.
    acabarSegmentos.mockResolvedValue({ actividadId: ID_ICU, deporte: "bici", pasos: [{}, {}], subidas: [] });
    const llegado = await pintar(ID_ICU);
    expect(llegado).toContain(`data-pieza="segmentos" data-actividad="${ID_ICU}"`);
    expect(llegado).not.toContain("data-hueco");
    acabarSegmentos.mockResolvedValue({ actividadId: ID_ICU, deporte: "bici", pasos: [], subidas: [] });
    expect(await pintar(ID_ICU)).not.toContain("Más de esta salida");
  });

  it("si el clima o los segmentos fallan, la ficha sigue: sin clima, y diciendo que los segmentos no se han podido leer", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    devolver([filaIcu()], [], ID_ICU);
    reconstruir({ detalle: CON_TRAZA, marcas: SIN_MARCAS, clima: CLIMA });
    climaDeLaActividad.mockRejectedValue(new Error("open-meteo"));
    empezarSegmentosDeLaSesion.mockResolvedValue(A_MEDIAS);
    acabarSegmentos.mockRejectedValue(new Error("segmentos"));

    const out = await pintar(ID_ICU);

    expect(out).toContain("Fondo con rampas");
    expect(out).not.toContain("El tiempo que hizo");
    expect(out).toMatch(/data-pieza="segmentos"[^>]*data-sin-leer/);
    expect(consola).toHaveBeenCalledTimes(2);
    consola.mockRestore();
  });
});

describe("la vuelta", () => {
  it("lleva el nombre de donde se vino; sin saberlo, a Actividades", async () => {
    devolver([filaIcu()], [], ID_ICU);
    expect(await pintar(ID_ICU)).toContain('href="/actividades"');

    cabeceras.referer = "https://nexo.test/calendario?semana=2026-03-09";
    const out = await pintar(ID_ICU);
    expect(out).toContain("Calendario");
    expect(out).toContain('href="/calendario?semana=2026-03-09"');
  });

  it("con `?desde=calendario` vuelve al día, también tras una recarga y al redirigir a la gemela", async () => {
    devolver([filaIcu()], [], ID_ICU);
    const out = await pintar(ID_ICU, "calendario");
    expect(out).toContain('href="/calendario/dia/2026-03-14"');
    expect(out).toContain("Calendario");

    devolver([filaIcu()], [filaTp()], ID_TP);
    await expect(pintar(ID_TP, "calendario")).rejects.toThrow(`NEXT_REDIRECT /actividades/${ID_ICU}?desde=calendario`);
    await expect(pintar(ID_TP, "//otra.web")).rejects.toThrow(new RegExp(`/actividades/${ID_ICU}$`));
  });
});

describe("ids que no son de ninguna fuente", () => {
  it("un id inventado es un 404 y no llega a leer nada", async () => {
    await expect(pintar("mi-entreno")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(leerDuenoDeLaActividad).not.toHaveBeenCalled();
    expect(leerActividad).not.toHaveBeenCalled();
  });

  it("un id de solo dígitos (de la fuente retirada) es un 404 y no llega a leer nada", async () => {
    await expect(pintar("14000000001")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(leerActividad).not.toHaveBeenCalled();
  });

  it("un tp-… que no existe en la base es un 404", async () => {
    leerDuenoDeLaActividad.mockResolvedValue({ ok: true, athleteId: null });
    await expect(pintar(ID_TP)).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
