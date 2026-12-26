import { describe, expect, it, vi } from "vitest";

import { leerRecordsGuardados, marcasDeLaFicha, MINIMO_PARA_RECORD, recordsDeLoGuardado } from "./marcas-de-la-ficha";

/**
 * «Tus mejores de esta salida»: las marcas en filas y cuál es récord, según la
 * copia guardada de los picos (`athlete_picos`). Nada se calcula del histórico.
 */

const todo = (over: { potencia?: unknown; ritmo?: unknown } = {}) => ({
  potencia: {
    puntos: [
      { duration_s: 5, max_watts: 356, achieved_in_activity_id: "i5001", achieved_at: "2026-03-14", degraded: false },
      { duration_s: 60, max_watts: 410, achieved_in_activity_id: "i4000", achieved_at: "2026-01-02", degraded: false },
      { duration_s: 300, max_watts: 230, achieved_in_activity_id: "i4000", achieved_at: "2026-01-02", degraded: false },
      { duration_s: 1200, max_watts: 0, achieved_in_activity_id: null, achieved_at: null, degraded: false },
    ],
    salidas: 40,
    conPotencia: 31,
    primera: "2025-09-01",
  },
  ritmo: {
    puntos: [
      { distancia_m: 1000, segundos: 221, actividad_id: "tp-abc", dia: "2026-02-01" },
      { distancia_m: 5000, segundos: 1210, actividad_id: "i4100", dia: "2026-02-01" },
      { distancia_m: 10000, segundos: null, actividad_id: null, dia: null },
    ],
    carreras: 22,
    conRitmo: 20,
    primera: "2025-09-01",
  },
  ...over,
});

describe("recordsDeLoGuardado", () => {
  it("lee el mejor de siempre por duración y por distancia, sin los huecos", () => {
    const r = recordsDeLoGuardado(todo());
    expect(r?.potencia.get(5)).toEqual({ vatios: 356, actividad: "i5001" });
    expect(r?.potencia.has(1200)).toBe(false);
    expect(r?.ritmo.get(1000)).toEqual({ segundos: 221, actividad: "tp-abc" });
    expect(r?.ritmo.has(10000)).toBe(false);
  });

  it("con pocas sesiones en la curva no hay con qué comparar", () => {
    const pocas = todo();
    (pocas.potencia as { conPotencia: number }).conPotencia = MINIMO_PARA_RECORD - 1;
    (pocas.ritmo as { conRitmo: number }).conRitmo = 2;
    expect(recordsDeLoGuardado(pocas)).toBeNull();
  });

  it("lo que no tiene la forma esperada es «no hay copia»", () => {
    for (const raro of [null, undefined, "x", 3, [], {}, { potencia: { puntos: "no" }, ritmo: null }]) {
      expect(recordsDeLoGuardado(raro)).toBeNull();
    }
  });
});

describe("marcasDeLaFicha", () => {
  const records = recordsDeLoGuardado(todo());
  const potencia = [
    { clave: 5, valor: 356 },
    { clave: 60, valor: 338 },
    { clave: 300, valor: 234 },
    { clave: 1200, valor: 207 },
  ];

  it("las de potencia: «5 s» y «356 W», y es récord la que la copia apunta a esta actividad o la que la supera", () => {
    const [g] = marcasDeLaFicha({ distancia: [], potencia }, { disciplina: "ciclismo", ids: ["i5001", null], records });
    expect(g.id).toBe("potencia");
    expect(g.filas.map((f) => [f.nombre, f.valor.replace(/\s/g, " "), f.record])).toEqual([
      ["5 s", "356 W", true], // la copia dice que su mejor es de esta salida
      ["1 min", "338 W", false], // tiene 410 de otro día
      ["5 min", "234 W", true], // supera los 230 guardados: la copia aún no la ha visto
      ["20 min", "207 W", false], // la curva no tiene ese punto: no se sabe
    ]);
  });

  it("vale cualquiera de los nombres de la actividad (el fundido, el de intervals.icu, el de TrainingPeaks)", () => {
    const [g] = marcasDeLaFicha({ distancia: [{ clave: 1000, valor: 221 }], potencia: [] }, { disciplina: "carrera", ids: ["i777", "tp-abc"], records });
    expect(g.id).toBe("distancia");
    expect(g.filas[0]).toMatchObject({ nombre: "1 km", valor: "3:41", detalle: "3:41 /km", record: true });
  });

  it("por distancia: el tiempo y su ritmo; récord si baja del guardado", () => {
    const [g] = marcasDeLaFicha(
      {
        distancia: [
          { clave: 5000, valor: 1200 },
          { clave: 10000, valor: 2500 },
        ],
        potencia: [],
      },
      { disciplina: "carrera", ids: ["i9"], records },
    );
    expect(g.filas.map((f) => [f.nombre, f.valor, f.detalle, f.record])).toEqual([
      ["5 km", "20:00", "4:00 /km", true],
      ["10 km", "41:40", "4:10 /km", false],
    ]);
  });

  it("fuera del deporte de la curva no se compara: la potencia corriendo no es récord de la curva de ciclismo", () => {
    const grupos = marcasDeLaFicha({ distancia: [{ clave: 1000, valor: 200 }], potencia }, { disciplina: "carrera", ids: ["i5001"], records });
    expect(grupos.map((g) => g.id)).toEqual(["potencia", "distancia"]);
    expect(grupos[0].filas.some((f) => f.record)).toBe(false);
    expect(grupos[1].filas[0].record).toBe(true);
  });

  it("sin copia no hay récords, y sin marcas no hay grupos", () => {
    expect(marcasDeLaFicha({ distancia: [], potencia }, { disciplina: "ciclismo", ids: ["i5001"], records: null })[0].filas.some((f) => f.record)).toBe(false);
    expect(marcasDeLaFicha({ distancia: [], potencia: [] }, { disciplina: "ciclismo", ids: ["i5001"], records })).toEqual([]);
  });
});

describe("leerRecordsGuardados", () => {
  const cliente = (respuesta: unknown) => {
    const maybeSingle = vi.fn(async () => respuesta);
    const eq = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ select }));
    return { from, select, eq };
  };

  it("pide UNA fila por su clave y, de su JSON, solo lo de siempre", async () => {
    const c = cliente({ data: { todo: todo() }, error: null });
    const r = await leerRecordsGuardados(c, "a1");
    expect(c.from).toHaveBeenCalledWith("athlete_picos");
    expect(c.select).toHaveBeenCalledWith("todo:payload->porPeriodo->todo");
    expect(c.eq).toHaveBeenCalledWith("athlete_id", "a1");
    expect(r?.potencia.get(5)?.vatios).toBe(356);
  });

  it("nunca lanza: sin fila, con error o con un cliente que no sabe, es «no hay copia»", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await leerRecordsGuardados(cliente({ data: null, error: null }), "a1")).toBeNull();
    expect(await leerRecordsGuardados(cliente({ data: null, error: { message: "no existe" } }), "a1")).toBeNull();
    expect(await leerRecordsGuardados({}, "a1")).toBeNull();
    aviso.mockRestore();
  });
});
