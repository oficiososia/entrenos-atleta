import { describe, expect, it } from "vitest";

import { entradaDeEstadisticas, esRecienGanada, proximasMasCerca, vitrinaDe, type ProximaInsignia } from "@/lib/grupo-social/vitrina";

const semana = (lunes: string, planificadas: number, hechas: number, extra: Record<string, unknown> = {}) => ({
  semana: lunes,
  planificadas,
  hechas,
  nados_hechos: 0,
  segundos_hechos: hechas * 3600,
  meta_alcanzada: null,
  ...extra,
});

describe("entradaDeEstadisticas (snake_case de la base → insignias.ts)", () => {
  it("traduce y se queda con la ficha pedida", () => {
    const e = entradaDeEstadisticas(
      [
        { athlete_id: "otro", semanas: [semana("2026-10-26", 9, 9)], meses: [], records: [], ganadas: [] },
        {
          athlete_id: "yo",
          semanas: [semana("2026-10-26", 4, 3, { nados_hechos: 2, meta_alcanzada: true, lesion: true })],
          meses: [{ mes: "2026-10", segundos: 36000, planificadas: 16, hechas: 14 }],
          records: [{ deporte: "carrera", dia: "2026-10-30", metros: 12000 }],
          ganadas: [{ clave: "semana_cumplida", periodo: "2026-W44" }],
        },
      ],
      "yo",
    );
    expect(e.semanas).toEqual([
      {
        semana: "2026-10-26",
        planificadas: 4,
        hechas: 3,
        nadosHechos: 2,
        segundosHechos: 10800,
        // `meta_alcanzada` no se usa aunque llegue (true arriba), y una `lesion`
        // vieja que llegara se descarta: las insignias no miran lesiones.
        metaAlcanzada: null,
      },
    ]);
    expect(e.meses[0]).toEqual({ mes: "2026-10", segundos: 36000, planificadas: 16, hechas: 14 });
    expect(e.records[0]).toEqual({ deporte: "carrera", dia: "2026-10-30", metros: 12000 });
    expect(e.ganadas).toEqual([{ clave: "semana_cumplida", periodo: "2026-W44" }]);
  });

  it("los récords de desnivel («desnivel_*») van aparte y no se confunden con distancia", () => {
    const e = entradaDeEstadisticas(
      [
        {
          athlete_id: "yo",
          semanas: [],
          meses: [],
          records: [
            { deporte: "ciclismo", dia: "2026-11-03", metros: 80000 },
            { deporte: "desnivel_ciclismo", dia: "2026-11-03", metros: 1200 },
            { deporte: "desnivel_carrera", dia: "2026-11-04", metros: 640 },
            { deporte: "desnivel_natacion", dia: "2026-11-04", metros: 90 },
          ],
          ganadas: [],
        },
      ],
      "yo",
    );
    expect(e.records).toEqual([{ deporte: "ciclismo", dia: "2026-11-03", metros: 80000 }]);
    expect(e.desniveles).toEqual([
      { deporte: "ciclismo", dia: "2026-11-03", metros: 1200 },
      { deporte: "carrera", dia: "2026-11-04", metros: 640 },
    ]);
  });

  it("la vitrina enseña el desnivel conseguido y el siguiente", () => {
    const entrada = entradaDeEstadisticas(
      [{ athlete_id: "yo", semanas: [], meses: [], records: [{ deporte: "desnivel_ciclismo", dia: "2026-11-05", metros: 1200 }], ganadas: [] }],
      "yo",
    );
    const v = vitrinaDe([], entrada, "2026-11-08");
    expect(v.enCamino.map((x) => x.titulo)).toEqual(["+500 m de desnivel en bici", "+1000 m de desnivel en bici"]);
    const prox = v.proximas.find((x) => x.clave === "desnivel" && x.periodo === "ciclismo-2000");
    expect(prox?.progreso).toBe("Tu mejor: 1200 de 2000 m");
  });

  it("descarta lo que no tiene forma (jsonb manda lo que sea)", () => {
    const e = entradaDeEstadisticas(
      [
        {
          athlete_id: "yo",
          semanas: [semana("ayer", 1, 1), null as unknown as Record<string, unknown>],
          meses: [{ mes: "octubre" }],
          records: [{ deporte: "remo", dia: "2026-10-01", metros: 5000 }],
          ganadas: [{ clave: "inventada", periodo: "x" }],
        },
      ],
      "yo",
    );
    expect(e).toEqual({ semanas: [], meses: [], records: [], desniveles: [], logros: [], ganadas: [] });
  });

  it("sin filas, entrada vacía", () => {
    expect(entradaDeEstadisticas([], "yo")).toEqual({ semanas: [], meses: [], records: [], desniveles: [], logros: [], ganadas: [] });
  });

  it("con varias fichas y ninguna la del grupo, entrada vacía (no coge la de otro grupo)", () => {
    const e = entradaDeEstadisticas(
      [{ athlete_id: "otra", semanas: [semana("2026-10-26", 9, 9)], meses: [], records: [], ganadas: [] }],
      "yo",
    );
    expect(e).toEqual({ semanas: [], meses: [], records: [], desniveles: [], logros: [], ganadas: [] });
  });
});

describe("vitrinaDe", () => {
  it("agrupa las repetidas con su número de veces, la más reciente primero", () => {
    const v = vitrinaDe(
      [
        { clave: "semana_cumplida", periodo: "2026-W45", ganada_en: "2026-11-10T03:00:00Z" },
        { clave: "semana_cumplida", periodo: "2026-W46", ganada_en: "2026-11-17T03:00:00Z" },
        { clave: "primera_distancia", periodo: "carrera-10000", ganada_en: "2026-11-05T03:00:00Z" },
        { clave: "inventada" as never, periodo: "x", ganada_en: "2026-11-20T03:00:00Z" },
      ],
      null,
      "2026-11-20",
    );
    expect(v.ganadas.map((g) => [g.titulo, g.veces])).toEqual([
      ["Semana cumplida", 2],
      ["Primeros 10 km corriendo", 1],
    ]);
    // El periodo viaja con la insignia (el de la última vez): de él sale el dorsal.
    expect(v.ganadas.map((g) => g.periodo)).toEqual(["2026-W46", "carrera-10000"]);
    expect(v.enCamino).toEqual([]);
    expect(v.proximas).toEqual([]);
  });

  it("enseña lo conseguido que el cron aún no ha otorgado, y no lo ya otorgado", () => {
    // Cinco semanas de 2026 cumplidas antes y la del 2-nov (la primera que vale:
    // inicioInsignias), la 6.ª del año: «6 semanas cumplidas en 2026».
    const lunes = ["2026-09-28", "2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02"];
    const entrada = entradaDeEstadisticas(
      [{ athlete_id: "yo", semanas: lunes.map((l) => semana(l, 4, 4)), meses: [], records: [], ganadas: [] }],
      "yo",
    );
    const sinOtorgar = vitrinaDe([], entrada, "2026-11-10");
    expect(sinOtorgar.enCamino.map((i) => i.titulo)).toContain("6 semanas cumplidas en 2026");
    const otorgada = vitrinaDe(
      [{ clave: "semana_cumplida", periodo: "6-2026", ganada_en: "2026-11-09T03:00:00Z" }],
      entrada,
      "2026-11-10",
    );
    expect(otorgada.enCamino.map((i) => i.titulo)).not.toContain("6 semanas cumplidas en 2026");
  });

  it("meta_del_grupo: nunca «en camino» calculada en cliente, aunque llegue meta_alcanzada; sí ganada", () => {
    const entrada = entradaDeEstadisticas(
      [
        {
          athlete_id: "yo",
          semanas: [semana("2026-11-02", 4, 4, { meta_alcanzada: true })],
          meses: [],
          records: [],
          ganadas: [],
        },
      ],
      "yo",
    );
    const v = vitrinaDe([], entrada, "2026-11-10");
    expect(v.enCamino.map((i) => i.clave)).not.toContain("meta_del_grupo");
    expect(v.proximas.map((p) => p.clave)).not.toContain("meta_del_grupo");
    const ganada = vitrinaDe(
      [{ clave: "meta_del_grupo", periodo: "2026-W45", ganada_en: "2026-11-09T03:00:00Z" }],
      entrada,
      "2026-11-10",
    );
    expect(ganada.ganadas.map((g) => g.clave)).toContain("meta_del_grupo");
  });

  it("próximas: racha, agua y el siguiente hito de cada deporte", () => {
    const entrada = entradaDeEstadisticas(
      [
        {
          athlete_id: "yo",
          semanas: [semana("2026-11-02", 4, 4, { nados_hechos: 3 }), semana("2026-11-09", 4, 4, { nados_hechos: 3 })],
          meses: [],
          records: [{ deporte: "carrera", dia: "2026-11-05", metros: 12000 }],
          ganadas: [],
        },
      ],
      "yo",
    );
    const v = vitrinaDe([], entrada, "2026-11-20");
    const porTitulo = Object.fromEntries(v.proximas.map((p) => [p.titulo, p]));
    expect(porTitulo["4 semanas seguidas"]!.progreso).toBe("2 de 4 semanas");
    expect(porTitulo["4 semanas seguidas"]!.fraccion).toBeCloseTo(0.5);
    expect(porTitulo["Agua constante · 4 semanas"]!.progreso).toMatch(/^2 de 4 semanas/);
    expect(porTitulo["Primeros 15 km corriendo"]!.progreso).toBe("Tu mejor: 12 de 15 km");
    expect(porTitulo["Primeros 1,5 km nadando"]!.progreso).toBe("Aún sin 1,5 km");
    expect(porTitulo["6 semanas cumplidas en 2026"]!.progreso).toBe("2 de 6 semanas este año");
  });
});

describe("esRecienGanada", () => {
  const ahora = new Date("2026-11-20T12:00:00Z");
  it("las «en camino» y las otorgadas en la última semana, sí; las de antes, no", () => {
    expect(esRecienGanada({ ultima: null }, ahora)).toBe(true);
    expect(esRecienGanada({ ultima: "2026-11-14T03:00:00Z" }, ahora)).toBe(true);
    expect(esRecienGanada({ ultima: "2026-11-10T03:00:00Z" }, ahora)).toBe(false);
    expect(esRecienGanada({ ultima: "no es una fecha" }, ahora)).toBe(false);
  });
});

describe("vitrinaDe · metas del mes del grupo (fase 2)", () => {
  const meta = (x: Record<string, unknown>) => ({
    mes: "2026-11",
    clave: "natacion" as const,
    unidad: "km" as const,
    modo: "auto" as const,
    hecho: 40,
    objetivo: 50,
    record: null,
    alcanzada: false,
    record_batido: false,
    mi_parte: 3,
    participantes: 6,
    ...x,
  });

  it("meta alcanzada y récord batido con su parte → en camino, con la entrega del día 1", () => {
    const v = vitrinaDe([], null, "2026-11-20", undefined, [meta({ alcanzada: true, record_batido: true })]);
    expect(v.enCamino.map((i) => i.clave)).toEqual(["meta_mes_natacion", "record_grupo_natacion"]);
    expect(v.enCamino[0]!.entrega).toBe("El día 1 de diciembre, al cerrar el mes.");
    expect(v.enCamino[0]!.titulo).toBe("Meta del mes · Natación");
  });

  it("sin aportar nada ese mes, ni en camino ni próxima; ya otorgada, no se repite", () => {
    expect(vitrinaDe([], null, "2026-11-20", undefined, [meta({ alcanzada: true, mi_parte: 0 })])).toMatchObject({ enCamino: [], proximas: [] });
    const v = vitrinaDe(
      [{ clave: "meta_mes_natacion", periodo: "2026-11", ganada_en: "2026-12-01T06:00:00Z" }],
      null,
      "2026-11-20",
      undefined,
      [meta({ alcanzada: true })],
    );
    expect(v.enCamino).toEqual([]);
  });

  it("aún sin llegar → próxima con el % del grupo; grupo pequeño, sin cifras ni barra", () => {
    const v = vitrinaDe([], null, "2026-11-20", undefined, [meta({}), meta({ clave: "carrera", hecho: null, objetivo: null })]);
    expect(v.proximas[0]).toMatchObject({ clave: "meta_mes_natacion", progreso: "El grupo lleva el 80 % de la meta de natación", fraccion: 0.8 });
    expect(v.proximas[1]).toMatchObject({ clave: "meta_mes_carrera", progreso: "El grupo está en marcha este mes", fraccion: 0 });
  });

  it("una meta en «sin meta» no sale", () => {
    expect(vitrinaDe([], null, "2026-11-20", undefined, [meta({ modo: "sin_meta", alcanzada: true })]).enCamino).toEqual([]);
  });
});

describe("proximasMasCerca (las tres de la tarjeta de «Mis insignias»)", () => {
  const p = (titulo: string, fraccion: number): ProximaInsignia => ({ clave: "racha_4", periodo: "", titulo, progreso: "", fraccion });

  it("se queda con las tres de más progreso, de más a menos", () => {
    const lista = [p("a", 0.1), p("b", 0.79), p("c", 0), p("d", 0.5), p("e", 0.95)];
    expect(proximasMasCerca(lista).map((x) => x.titulo)).toEqual(["e", "b", "d"]);
  });

  it("a igualdad de progreso, respeta el orden de siempre; con menos de tres, todas", () => {
    expect(proximasMasCerca([p("x", 0), p("y", 0), p("z", 0), p("w", 0)]).map((x) => x.titulo)).toEqual(["x", "y", "z"]);
    expect(proximasMasCerca([p("solo", 0.2)])).toHaveLength(1);
  });
});
