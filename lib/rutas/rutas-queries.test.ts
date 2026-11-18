import { beforeEach, describe, expect, it, vi } from "vitest";

import { codificarRuta } from "./forma-de-la-ruta";

/** Lo que responde cada tabla, y los filtros que se le pidieron. */
const datos: Record<string, { data: unknown; error: unknown }> = {};
const filtros: string[] = [];

function consulta(tabla: string) {
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => (filtros.push(`${c}=${v}`), q),
    in: (c: string, v: unknown[]) => (filtros.push(`${c} in ${v.join(",")}`), q),
    gte: () => q,
    order: () => q,
    limit: () => q,
    then: (ok: (r: unknown) => unknown) => Promise.resolve(datos[tabla]).then(ok),
  };
  return q;
}

vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), cache: <T,>(f: T) => f }));
vi.mock("@/lib/auth", () => ({ currentAthleteIdOrNull: async () => "a1" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: (t: string) => consulta(t) }) }));

import { leerMisRutas, leerRuta, leerRutas, leerVelocidadesHabituales } from "./rutas-queries";

const forma = codificarRuta([
  { lat: 40, lon: -3.7, ele: 600 },
  { lat: 40.1, lon: -3.7, ele: 650 },
]);
const fila = (id: string, nombre: string) => ({
  id,
  nombre,
  deporte: "bici",
  origen: "gpx",
  largo_m: 11_000,
  subida_m: 50,
  en_linea_recta: false,
  puntos: forma.polilinea,
  alturas: forma.alturas,
  pueblos: null,
});

beforeEach(() => {
  filtros.length = 0;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("leerMisRutas", () => {
  it("las suyas, sin las filas que no se entienden", async () => {
    datos.athlete_routes = { data: [fila("r1", "Una"), { ...fila("r2", "Rara"), deporte: "remo" }], error: null };
    const r = await leerMisRutas();
    expect(r.estado === "ok" && r.datos.map((x) => x.nombre)).toEqual(["Una"]);
    expect(filtros).toContain("athlete_id=a1");
  });

  it("sin la tabla lo dice; otro fallo es un error, no una lista vacía", async () => {
    datos.athlete_routes = { data: null, error: { code: "PGRST205" } };
    expect(await leerMisRutas()).toEqual({ estado: "sin-tabla" });
    datos.athlete_routes = { data: null, error: { code: "57014" } };
    expect(await leerMisRutas()).toEqual({ estado: "error" });
  });
});

describe("leerRutas / leerRuta", () => {
  it("en el orden pedido, con su forma; la que no está, fuera", async () => {
    datos.athlete_routes = { data: [fila("r1", "Una"), fila("r2", "Dos")], error: null };
    const r = await leerRutas(["r2", "r9", "r1"]);
    expect(r.estado === "ok" && r.datos.map((x) => x.id)).toEqual(["r2", "r1"]);
    expect(r.estado === "ok" && r.datos[0].puntos[1]).toEqual({ lat: 40.1, lon: -3.7, ele: 650 });
  });

  it("una que no existe es `null`", async () => {
    datos.athlete_routes = { data: [], error: null };
    expect(await leerRuta("r9")).toEqual({ estado: "ok", datos: null });
  });
});

describe("leerVelocidadesHabituales", () => {
  it("de sus salidas de intervals.icu, por deporte", async () => {
    datos.intervals_activities = {
      data: [
        { type: "Ride", distance_m: 60_000, moving_time_s: 7200, trainer: false },
        { type: "Run", distance_m: 10_000, moving_time_s: 3000, trainer: false },
      ],
      error: null,
    };
    expect(await leerVelocidadesHabituales()).toEqual({ bici: { kmh: 30, salidas: 1 }, carrera: { kmh: 12, salidas: 1 } });
  });

  it("si la lectura falla, las de por defecto", async () => {
    datos.intervals_activities = { data: null, error: { code: "57014" } };
    const v = await leerVelocidadesHabituales();
    expect(v.bici.salidas).toBe(0);
    expect(v.carrera.salidas).toBe(0);
  });
});
