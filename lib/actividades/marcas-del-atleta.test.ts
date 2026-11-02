import { describe, expect, it } from "vitest";

import { DIAS_DE_MARCA_NUEVA, mejoresMarcas } from "./marcas-del-atleta";
import type { CurvaDePotencia } from "@/lib/actividades/curva-de-potencia";
import type { CurvaDeRitmo } from "@/lib/carga/picos-de-carrera";

/** Las marcas de la lista: solo las que tienen dato, y «nueva» si es de los últimos 30 días. */

const potencia = (puntos: Array<[number, number, string | null]>): CurvaDePotencia => ({
  puntos: puntos.map(([d, w, at]) => ({ duration_s: d, max_watts: w, achieved_in_activity_id: "a", achieved_at: at, degraded: false })),
  salidas: 1,
  conPotencia: 1,
  primera: null,
});
const ritmo = (puntos: Array<[number, number | null, string | null]>): CurvaDeRitmo => ({
  puntos: puntos.map(([m, s, dia]) => ({ distancia_m: m, segundos: s, actividad_id: "b", dia })),
  carreras: 1,
  conRitmo: 1,
  primera: null,
});

const HOY = "2026-11-02";

describe("mejoresMarcas", () => {
  it("toma 5 km, 10 km, media y maratón de la curva de ritmo, y no las distancias sin dato", () => {
    const r = mejoresMarcas({
      potencia: potencia([]),
      ritmo: ritmo([[1000, 220, "2026-10-01"], [5000, 1450, "2026-10-20T08:00:00"], [10000, 3010, "2025-05-01"], [21097, null, null]]),
      hoy: HOY,
      bici: true,
      carrera: true,
    });
    expect(r).toEqual([
      { disciplina: "carrera", distanciaM: 5000, segundos: 1450, dia: "2026-10-20", nueva: true },
      { disciplina: "carrera", distanciaM: 10000, segundos: 3010, dia: "2025-05-01", nueva: false },
    ]);
  });

  it("toma 5 min, 20 min y 1 h de la curva de potencia, sin los ceros", () => {
    const r = mejoresMarcas({
      potencia: potencia([[5, 900, "2026-10-30T00:00:00+00:00"], [300, 310, "2026-10-30T00:00:00+00:00"], [1200, 0, null], [3600, 220, "2026-01-02"]]),
      ritmo: ritmo([]),
      hoy: HOY,
      bici: true,
      carrera: true,
    });
    expect(r.map((m) => (m.disciplina === "ciclismo" ? [m.duracionS, m.vatios, m.nueva] : null))).toEqual([
      [300, 310, true],
      [3600, 220, false],
    ]);
  });

  it(`«nueva» dura ${DIAS_DE_MARCA_NUEVA} días con hoy incluido`, () => {
    const r = mejoresMarcas({
      potencia: potencia([[300, 300, "2026-10-04"], [1200, 280, "2026-10-03"]]),
      ritmo: ritmo([]),
      hoy: HOY,
      bici: true,
      carrera: false,
    });
    expect(r.map((m) => m.nueva)).toEqual([true, false]);
  });

  it("respeta el filtro de deporte", () => {
    const r = mejoresMarcas({
      potencia: potencia([[300, 300, "2026-10-04"]]),
      ritmo: ritmo([[5000, 1500, "2026-10-04"]]),
      hoy: HOY,
      bici: false,
      carrera: true,
    });
    expect(r.map((m) => m.disciplina)).toEqual(["carrera"]);
  });
});
