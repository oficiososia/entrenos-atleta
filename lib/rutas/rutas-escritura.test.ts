import { beforeEach, describe, expect, it, vi } from "vitest";

const brouter = vi.fn();
vi.mock("./brouter-consulta", () => ({ consultarBrouter: (url: string, opciones?: unknown) => brouter(url, opciones) }));

/** Lo último que se mandó a la tabla y lo que responde. */
const base = {
  insertado: null as Record<string, unknown> | null,
  insertados: [] as Record<string, unknown>[],
  respuesta: {} as { data?: unknown; error?: unknown },
  respuestas: [] as { data?: unknown; error?: unknown }[],
};
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      insert: (fila: Record<string, unknown>) => {
        base.insertado = fila;
        base.insertados.push(fila);
        return { select: () => ({ single: async () => base.respuestas.shift() ?? base.respuesta }) };
      },
      update: () => ({ eq: () => ({ select: async () => base.respuesta }) }),
      delete: () => ({ eq: () => ({ select: async () => base.respuesta }) }),
    }),
  }),
}));

import { decodificarRuta } from "./forma-de-la-ruta";
import { borrarRuta, insertarRuta, renombrarRuta, trazarPorPueblos, trazarRecorrido } from "./rutas-escritura";

const GRADO = 111_195;
const PUEBLOS = [
  { nombre: "A", lat: 40, lon: -3.7 },
  { nombre: "B", lat: 40.1, lon: -3.7 },
];

beforeEach(() => {
  brouter.mockReset();
  base.insertado = null;
  base.insertados = [];
  base.respuesta = {};
  base.respuestas = [];
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("trazarPorPueblos", () => {
  it("por carretera, con la altitud de BRouter", async () => {
    brouter.mockResolvedValue({
      features: [
        {
          properties: { "track-length": "11500" },
          geometry: { coordinates: [[-3.7, 40, 650], [-3.69, 40.05, 700], [-3.7, 40.1, 690]] },
        },
      ],
    });
    const r = await trazarPorPueblos(PUEBLOS, "bici");
    expect(brouter).toHaveBeenCalledTimes(1);
    expect(r.enLineaRecta).toBe(false);
    expect(r.puntos[1]).toEqual({ lat: 40.05, lon: -3.69, ele: 700 });
  });

  it("si BRouter falla o no trae ruta, en línea recta", async () => {
    brouter.mockRejectedValue(new Error("brouter 503"));
    expect(await trazarPorPueblos(PUEBLOS, "carrera")).toEqual({
      puntos: [
        { lat: 40, lon: -3.7, ele: null },
        { lat: 40.1, lon: -3.7, ele: null },
      ],
      enLineaRecta: true,
    });
    brouter.mockResolvedValue({ features: [] });
    expect((await trazarPorPueblos(PUEBLOS, "carrera")).enLineaRecta).toBe(true);
  });
});

describe("insertarRuta", () => {
  const puntos = Array.from({ length: 101 }, (_, i) => ({ lat: 40 + (i * 100) / GRADO, lon: -3.7, ele: 600 + i }));

  it("simplifica, MIDE en el servidor y guarda la forma codificada", async () => {
    base.respuesta = { data: { id: "r1" }, error: null };
    const r = await insertarRuta({
      athleteId: "a1",
      nombre: "Subida",
      deporte: "bici",
      origen: "gpx",
      puntos,
      pueblos: null,
      enLineaRecta: false,
    });
    expect(r).toEqual({ ok: true, datos: { id: "r1" } });
    const fila = base.insertado!;
    expect(fila.largo_m).toBeGreaterThan(9_900);
    expect(fila.largo_m).toBeLessThan(10_100);
    expect(fila.subida_m).toBeGreaterThan(80);
    const vuelta = decodificarRuta(fila.puntos as string, fila.alturas as number[]);
    expect(vuelta.at(-1)).toEqual({ lat: expect.closeTo(40 + 10_000 / GRADO, 5), lon: -3.7, ele: 700 });
    expect(fila.pueblos).toBeNull();
  });

  it("guarda los pueblos sin nada más que nombre y posición", async () => {
    base.respuesta = { data: { id: "r2" }, error: null };
    await insertarRuta({
      athleteId: "a1",
      nombre: "A · B",
      deporte: "carrera",
      origen: "pueblos",
      puntos: [
        { lat: 40, lon: -3.7, ele: null },
        { lat: 40.1, lon: -3.7, ele: null },
      ],
      pueblos: [{ ...PUEBLOS[0], zona: "Madrid" } as never, PUEBLOS[1]],
      enLineaRecta: true,
    });
    expect(base.insertado!.pueblos).toEqual(PUEBLOS);
    expect(base.insertado!.en_linea_recta).toBe(true);
    expect(base.insertado!.alturas).toBeNull();
  });

  it("dice por qué no: sin tabla, el tope, o demasiado corta", async () => {
    const r = (error: unknown) => {
      base.respuesta = { data: null, error };
      return insertarRuta({ athleteId: "a1", nombre: "x", deporte: "bici", origen: "gpx", puntos, pueblos: null, enLineaRecta: false });
    };
    expect(await r({ code: "PGRST205" })).toEqual({ ok: false, motivo: "Aún no se pueden guardar rutas." });
    expect(await r({ code: "P0001", message: "Como mucho 50 rutas guardadas" })).toEqual({
      ok: false,
      motivo: "Como mucho 50 rutas. Borra una para guardar otra.",
    });
    const corta = await insertarRuta({
      athleteId: "a1",
      nombre: "x",
      deporte: "bici",
      origen: "gpx",
      puntos: puntos.slice(0, 2),
      pueblos: null,
      enLineaRecta: false,
    });
    expect(corta).toEqual({ ok: false, motivo: "La ruta es demasiado corta." });
  });
});

describe("renombrar y borrar", () => {
  it("sin fila tocada no se cuenta como hecho", async () => {
    base.respuesta = { data: [], error: null };
    expect(await renombrarRuta("r1", "Nueva")).toEqual({ ok: false, motivo: "Esa ruta ya no está." });
    expect(await borrarRuta("r1")).toEqual({ ok: false, motivo: "Esa ruta ya no está." });
    base.respuesta = { data: [{ id: "r1" }], error: null };
    expect(await renombrarRuta("r1", "Nueva")).toEqual({ ok: true, datos: undefined });
    expect(await borrarRuta("r1")).toEqual({ ok: true, datos: undefined });
  });
});

describe("trazarRecorrido", () => {
  const PUNTOS = [
    { lat: 42.46, lon: -2.44 },
    { lat: 42.4, lon: -2.43 },
  ];
  it("por carretera, sin línea recta de reserva", async () => {
    brouter.mockResolvedValue({
      features: [{ properties: { "track-length": "7000" }, geometry: { coordinates: [[-2.44, 42.46, 380], [-2.43, 42.4, 450]] } }],
    });
    const r = await trazarRecorrido(PUNTOS, "carrera");
    expect(r).toEqual({ ok: true, datos: [{ lat: 42.46, lon: -2.44, ele: 380 }, { lat: 42.4, lon: -2.43, ele: 450 }] });
    expect(brouter.mock.calls[0][0]).toContain("profile=hiking-beta");
  });
  it("si el vigilante de BRouter corta la ruta, UN reintento sin caché", async () => {
    brouter.mockRejectedValueOnce(new Error("brouter: operation killed by thread-priority-watchdog after 0 seconds"));
    brouter.mockResolvedValueOnce({
      features: [{ properties: { "track-length": "7000" }, geometry: { coordinates: [[-2.44, 42.46, 380], [-2.43, 42.4, 450]] } }],
    });
    expect((await trazarRecorrido(PUNTOS, "bici")).ok).toBe(true);
    expect(brouter).toHaveBeenCalledTimes(2);
    expect(brouter.mock.calls[1][1]).toEqual({ sinCache: true });
  });
  it("si BRouter falla, se dice (y por qué, si un punto cae lejos)", async () => {
    brouter.mockRejectedValue(new Error("brouter: target island detected for section 0"));
    expect(await trazarRecorrido(PUNTOS, "bici")).toEqual({ ok: false, motivo: expect.stringMatching(/lejos de una carretera/) });
    brouter.mockRejectedValue(new Error("brouter 503"));
    expect(await trazarRecorrido(PUNTOS, "bici")).toEqual({ ok: false, motivo: expect.stringMatching(/no responde/) });
    brouter.mockResolvedValue({ features: [] });
    expect((await trazarRecorrido(PUNTOS, "bici")).ok).toBe(false);
  });
});

describe("insertarRuta de una trazada", () => {
  const puntos = Array.from({ length: 101 }, (_, i) => ({ lat: 40 + (i * 100) / GRADO, lon: -3.7, ele: 600 + i }));
  const ruta = {
    athleteId: "a1",
    nombre: "Trazada",
    deporte: "bici" as const,
    origen: "trazada" as const,
    puntos,
    pueblos: null,
    enLineaRecta: false,
    puntosDePaso: [
      { lat: 40, lon: -3.7 },
      { lat: 40.09, lon: -3.7 },
    ],
  };
  it("guarda sus puntos de paso", async () => {
    base.respuesta = { data: { id: "r1" }, error: null };
    expect(await insertarRuta(ruta)).toEqual({ ok: true, datos: { id: "r1" } });
    expect(base.insertado).toMatchObject({ origen: "trazada", puntos_de_paso: ruta.puntosDePaso });
  });
  it("sin la migración, se guarda como la línea que es (gpx) y sin puntos de paso", async () => {
    base.respuestas = [{ data: null, error: { code: "23514", message: "violates check constraint" } }, { data: { id: "r2" }, error: null }];
    expect(await insertarRuta(ruta)).toEqual({ ok: true, datos: { id: "r2" } });
    expect(base.insertados).toHaveLength(2);
    expect(base.insertados[1].origen).toBe("gpx");
    expect(base.insertados[1]).not.toHaveProperty("puntos_de_paso");
  });
});
