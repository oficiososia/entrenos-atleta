import { describe, expect, it } from "vitest";

import { entradaDeEstadisticas, esRecienGanada, vitrinaDe } from "@/lib/grupo-social/vitrina";

const semana = (lunes: string, planificadas: number, hechas: number, extra: Record<string, unknown> = {}) => ({
  semana: lunes,
  planificadas,
  hechas,
  nados_hechos: 0,
  segundos_hechos: hechas * 3600,
  lesion: false,
  grupo_planificadas: 0,
  grupo_hechas: 0,
  meta_pct: null,
  ...extra,
});

describe("entradaDeEstadisticas (snake_case de la base → insignias.ts)", () => {
  it("traduce y se queda con la ficha pedida", () => {
    const e = entradaDeEstadisticas(
      [
        { athlete_id: "otro", semanas: [semana("2026-10-26", 9, 9)], meses: [], records: [], ganadas: [] },
        {
          athlete_id: "yo",
          semanas: [semana("2026-10-26", 4, 3, { nados_hechos: 2, lesion: true, meta_pct: 90 })],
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
        lesion: true,
        // El agregado del grupo no se usa aunque llegue (meta_pct: 90 arriba).
        grupoPlanificadas: 0,
        grupoHechas: 0,
        metaPct: null,
      },
    ]);
    expect(e.meses[0]).toEqual({ mes: "2026-10", segundos: 36000, planificadas: 16, hechas: 14 });
    expect(e.records[0]).toEqual({ deporte: "carrera", dia: "2026-10-30", metros: 12000 });
    expect(e.ganadas).toEqual([{ clave: "semana_cumplida", periodo: "2026-W44" }]);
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
    expect(e).toEqual({ semanas: [], meses: [], records: [], ganadas: [] });
  });

  it("sin filas, entrada vacía", () => {
    expect(entradaDeEstadisticas([], "yo")).toEqual({ semanas: [], meses: [], records: [], ganadas: [] });
  });

  it("con varias fichas y ninguna la del grupo, entrada vacía (no coge la de otro grupo)", () => {
    const e = entradaDeEstadisticas(
      [{ athlete_id: "otra", semanas: [semana("2026-10-26", 9, 9)], meses: [], records: [], ganadas: [] }],
      "yo",
    );
    expect(e).toEqual({ semanas: [], meses: [], records: [], ganadas: [] });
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
    // Semana del 2-nov (la primera que vale: inicioInsignias) cumplida y cerrada.
    const entrada = entradaDeEstadisticas(
      [{ athlete_id: "yo", semanas: [semana("2026-11-02", 4, 4)], meses: [], records: [], ganadas: [] }],
      "yo",
    );
    const sinOtorgar = vitrinaDe([], entrada, "2026-11-10");
    expect(sinOtorgar.enCamino.map((i) => i.titulo)).toContain("Semana cumplida");
    const otorgada = vitrinaDe(
      [{ clave: "semana_cumplida", periodo: "2026-W45", ganada_en: "2026-11-09T03:00:00Z" }],
      entrada,
      "2026-11-10",
    );
    expect(otorgada.enCamino.map((i) => i.titulo)).not.toContain("Semana cumplida");
  });

  it("meta_del_grupo: nunca «en camino» calculada en cliente, aunque llegue el agregado; sí ganada", () => {
    const entrada = entradaDeEstadisticas(
      [
        {
          athlete_id: "yo",
          semanas: [semana("2026-11-02", 4, 4, { grupo_planificadas: 20, grupo_hechas: 20, meta_pct: 85 })],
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
    expect(porTitulo["Agua constante"]!.progreso).toMatch(/^2 de 4 semanas/);
    expect(porTitulo["Primeros 21,1 km corriendo"]!.progreso).toBe("Tu mejor: 12 de 21,1 km");
    expect(porTitulo["Primeros 2 km nadando"]!.progreso).toBe("Aún sin 2 km");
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
