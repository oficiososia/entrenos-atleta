import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Lo que el atleta ve de sus sesiones de TrainingPeaks en /analitica (24-oct:
 * la cuenta de un atleta con 1155 sesiones importadas salía vacía):
 *
 *   · la curva de potencia entra con la MMP de su fichero (`trainingpeaks_mmp`),
 *     y la de ritmo con su ritmo por distancia, en cada periodo;
 *   · el tiempo en zonas entra con los minutos por zona de su fila del CSV
 *     (`trainingpeaks_activities.datos`), con todas sus zonas.
 *
 * La lectura de actividades y la base se sustituyen; las cuentas son las reales.
 */
const { leerActividades, cliente, despues } = vi.hoisted(() => ({
  leerActividades: vi.fn(),
  cliente: { tablas: {} as Record<string, unknown[]>, rpc: null as null | ((fn: string, args: Record<string, unknown>) => Promise<unknown>) },
  despues: [] as Array<() => Promise<unknown>>,
}));

vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (t: () => Promise<unknown>) => void despues.push(t),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    ...(cliente.rpc ? { rpc: cliente.rpc } : {}),
    from: (tabla: string) => ({
      select: () => ({
        in: async (col: string, ids: string[]) => ({
          data: (cliente.tablas[tabla] ?? []).filter((f) => ids.includes((f as Record<string, string>)[col])),
          error: null,
        }),
      }),
    }),
  })),
}));
vi.mock("@/lib/actividades/leer", async (original) => ({
  ...(await original<typeof import("@/lib/actividades/leer")>()),
  leerActividades,
}));

import type { Actividad } from "@/lib/actividades/fusion";
import { getPicosForAthlete, getZonesAggregateForAthlete, vaciarCacheDePicos } from "./cached-queries";

function deTp(id: string, dia: string, sport: string): Actividad {
  return {
    id,
    trainingpeaks_id: id,
    start_date_local: `${dia}T00:00:00+00:00`,
    sport_type: sport,
    detalle: { streams: null, hr_zone_buckets: null, power_zone_buckets: null },
  } as unknown as Actividad;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-24T10:00:00Z"));
  leerActividades.mockReset();
  vaciarCacheDePicos();
  cliente.tablas = {};
  cliente.rpc = null;
  despues.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("getPicosForAthlete — las curvas con los ficheros de TrainingPeaks", () => {
  it("el histórico toma el mejor de todas; los 90 días, solo los suyos", async () => {
    leerActividades.mockResolvedValue({
      ok: true,
      actividades: [deTp("tp-vieja", "2025-03-01", "Ride"), deTp("tp-nueva", "2026-10-10", "Ride"), deTp("tp-run", "2026-09-01", "Run")],
    });
    cliente.tablas.trainingpeaks_mmp = [
      { actividad_id: "tp-vieja", mmp: { "5": 900, "1200": 280 }, ritmo: null },
      { actividad_id: "tp-nueva", mmp: { "5": 800, "1200": 300 }, ritmo: null },
      { actividad_id: "tp-run", mmp: null, ritmo: { "1000": 210, "5000": 1150 } },
    ];
    const r = await getPicosForAthlete("a1");
    if (!r.ok) throw new Error("debía leer");
    const w = (p: "todo" | "90d", s: number) => r.porPeriodo[p].potencia.puntos.find((x) => x.duration_s === s)?.max_watts;
    expect(w("todo", 5)).toBe(900);
    expect(w("todo", 1200)).toBe(300);
    expect(w("90d", 5)).toBe(800);
    expect(r.porPeriodo.todo.potencia.conPotencia).toBe(2);
    expect(r.porPeriodo["90d"].potencia.conPotencia).toBe(1);
    // La curva de picos llega a 3 h (ventanas de picos), aunque no haya dato.
    expect(r.porPeriodo.todo.potencia.puntos.at(-1)?.duration_s).toBe(10800);
    expect(r.porPeriodo.todo.ritmo.puntos.find((p) => p.distancia_m === 5000)?.segundos).toBe(1150);
    expect(r.porPeriodo["90d"].ritmo.conRitmo).toBe(1);
    // La lectura es del histórico entero, SIN los streams embebidos (van en trozos, `lectura-ligera-de-picos.ts`).
    expect(leerActividades.mock.calls[0][1]).toEqual({ athleteIds: ["a1"] });
  });

  it("un fallo de lectura es ok:false, no unas curvas vacías", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    leerActividades.mockResolvedValue({ ok: false, error: "statement timeout" });
    expect(await getPicosForAthlete("a2")).toEqual({ ok: false, error: "statement timeout" });
  });
});

describe("getZonesAggregateForAthlete — los minutos por zona del CSV de TrainingPeaks", () => {
  it("una sesión solo de TrainingPeaks cuenta con sus 7 zonas de FC", async () => {
    leerActividades.mockResolvedValue({ ok: true, actividades: [deTp("tp-1", "2026-10-20", "Run"), deTp("tp-2", "2026-10-21", "Swim")] });
    cliente.tablas.trainingpeaks_activities = [
      { id: "tp-1", datos: { HRZone1Minutes: 10, HRZone2Minutes: 20, HRZone3Minutes: 5, HRZone4Minutes: 0, HRZone5Minutes: 0, HRZone6Minutes: 0, HRZone7Minutes: 1 } },
      { id: "tp-2", datos: { HRZone1Minutes: 30 } },
    ];
    const r = await getZonesAggregateForAthlete("a3", 30, "hr", "all");
    if (!r.ok) throw new Error("debía leer");
    expect(r.zonas.activitiesIncluded).toBe(2);
    expect(r.zonas.perZone).toHaveLength(7);
    expect(r.zonas.perZone[0].seconds).toBe(40 * 60);
    expect(r.zonas.perZone[6].seconds).toBe(60);

    const carrera = await getZonesAggregateForAthlete("a3", 30, "hr", "carrera");
    if (!carrera.ok) throw new Error("debía leer");
    expect(carrera.zonas.activitiesIncluded).toBe(1);
  });

  it("un fallo de lectura es ok:false, nunca «sin datos»", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    leerActividades.mockResolvedValue({ ok: false, error: "boom" });
    expect(await getZonesAggregateForAthlete("a4", 30, "hr", "all")).toEqual({ ok: false, error: "boom" });
  });
});

describe("getPicosForAthlete — la caché corta", () => {
  it("las peticiones concurrentes y las siguientes (60 s) comparten UNA lectura; un fallo no se guarda", async () => {
    leerActividades.mockResolvedValue({ ok: true, actividades: [deTp("tp-1", "2026-10-01", "Ride")] });
    await Promise.all([getPicosForAthlete("a1"), getPicosForAthlete("a1"), getPicosForAthlete("a1")]);
    await getPicosForAthlete("a1");
    expect(leerActividades).toHaveBeenCalledTimes(1);

    leerActividades.mockResolvedValue({ ok: false, error: "canceling statement due to statement timeout" });
    const fallo = await getPicosForAthlete("a2");
    expect(fallo.ok).toBe(false);
    await Promise.resolve();
    leerActividades.mockResolvedValue({ ok: true, actividades: [] });
    expect((await getPicosForAthlete("a2")).ok).toBe(true);
  });
});

describe("getPicosForAthlete — la petición nunca calcula (23-dic: 499 actividades, 59 MB de streams)", () => {
  const payload = (hoy: string) => {
    const curva = { puntos: [{ duration_s: 5, max_watts: 700, achieved_in_activity_id: null, achieved_at: null, degraded: false }], salidas: 1, conPotencia: 1, primera: hoy };
    const ritmo = { puntos: [], carreras: 0, conRitmo: 0, primera: null };
    return {
      v: 1,
      hoy,
      porPeriodo: { todo: { potencia: curva, ritmo }, temporada: { potencia: curva, ritmo }, "90d": { potencia: curva, ritmo } },
      modelo: curva,
      potenciaCarrera: { hasPower: false, activitiesWithPower: 0, mmp: [], model: null, powerZoneBuckets: null },
    };
  };
  const rpcCon = (estado: unknown) => {
    const llamadas: string[] = [];
    cliente.rpc = async (fn: string) => {
      llamadas.push(fn);
      if (fn === "fn_picos_estado") return { data: estado, error: null };
      return { data: true, error: null };
    };
    return llamadas;
  };

  it("copia VIEJA: se pinta ya, con su fecha, y el recálculo queda para después de responder", async () => {
    rpcCon({ clave: "nueva", guardada: "vieja", payload: payload("2026-11-27"), calculando: false });
    leerActividades.mockResolvedValue({ ok: true, actividades: [] });
    const r = await getPicosForAthlete("gonzalo");
    if (!r.ok) throw new Error("debía servir la copia");
    expect(r.actualizadoEl).toBe("2026-11-27");
    expect(r.porPeriodo.todo.potencia.puntos[0].max_watts).toBe(700);
    expect(leerActividades).not.toHaveBeenCalled();
    expect(despues).toHaveLength(1);
    await despues[0]();
    expect(leerActividades).toHaveBeenCalledTimes(1);
  });

  it("SIN copia: «calculando» (y no se guarda en la caché corta: la siguiente visita vuelve a preguntar)", async () => {
    const llamadas = rpcCon({ clave: "k", guardada: null, payload: null, calculando: false });
    expect(await getPicosForAthlete("ivan")).toEqual({ ok: false, calculando: true });
    expect(leerActividades).not.toHaveBeenCalled();
    await getPicosForAthlete("ivan");
    expect(llamadas.filter((f) => f === "fn_picos_estado")).toHaveLength(2);
  });

  it("copia AL DÍA: sin fecha que avisar y sin recálculo", async () => {
    rpcCon({ clave: "k", guardada: "k", payload: payload("2026-10-24"), calculando: false });
    const r = await getPicosForAthlete("a1");
    expect(r.ok && r.actualizadoEl).toBeNull();
    expect(despues).toHaveLength(0);
  });
});
