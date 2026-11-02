import { describe, expect, it } from "vitest";

import type { FilaFeed, FilaInsignia } from "@/lib/grupo-social/contrato";
import {
  companerosDelDia,
  cursorDesdeElDia,
  diaConGrupo,
  fraseDelGrupoEseDia,
  inicialesDe,
  insigniaReciente,
  lineasDelGrupo,
  nombresEnFrase,
  veAlGrupo,
} from "@/lib/grupo-social/en-hoy";

const YO = "a-yo";

function fila(p: Partial<FilaFeed>): FilaFeed {
  return {
    item_tipo: "sesion",
    item_id: Math.random().toString(36).slice(2),
    athlete_id: "a-1",
    nombre: "Ana G.",
    es_mio: false,
    deporte: "carrera",
    titulo: "Rodaje",
    duracion_s: 3600,
    distancia_m: 10000,
    dia: "2026-11-02",
    franja: null,
    insignia_clave: null,
    insignia_periodo: null,
    n_aplausos: 0,
    yo_aplaudi: false,
    n_comentarios: 0,
    cursor_feed: "x",
    ...p,
  };
}

function insignia(p: Partial<FilaInsignia>): FilaInsignia {
  return {
    id: "i-1",
    athlete_id: YO,
    clave: "racha_4",
    periodo: "2026-10-27",
    ganada_en: "2026-11-01T02:00:00Z",
    detalle: {},
    ...p,
  };
}

describe("veAlGrupo", () => {
  it("solo quien comparte sus entrenos y es mayor", () => {
    expect(veAlGrupo({ comparte_entrenos: true, es_menor: false })).toBe(true);
    expect(veAlGrupo({ comparte_entrenos: false, es_menor: false })).toBe(false);
    expect(veAlGrupo({ comparte_entrenos: true, es_menor: true })).toBe(false);
  });
});

describe("insigniaReciente", () => {
  it("la más nueva de su ficha dentro de la semana, con su título", () => {
    const r = insigniaReciente(
      [
        insignia({ id: "vieja", ganada_en: "2026-10-30T02:00:00Z", clave: "semana_cumplida" }),
        insignia({ id: "nueva", ganada_en: "2026-11-01T02:00:00Z" }),
      ],
      YO,
      "2026-11-02",
    );
    expect(r?.id).toBe("nueva");
    expect(r?.titulo).toBe("4 semanas seguidas");
    expect(r?.dia).toBe("2026-11-01");
  });

  it("descarta otras fichas y lo que tiene más de una semana", () => {
    expect(insigniaReciente([insignia({ athlete_id: "otra" })], YO, "2026-11-02")).toBeNull();
    expect(insigniaReciente([insignia({ ganada_en: "2026-10-26T12:00:00Z" })], YO, "2026-11-02")).toBeNull();
    // El séptimo día hacia atrás aún cuenta (hoy incluido).
    expect(insigniaReciente([insignia({ ganada_en: "2026-10-27T12:00:00Z" })], YO, "2026-11-02")).not.toBeNull();
  });

  it("el día es el de Madrid, no el de UTC", () => {
    // 23:30 UTC del 26 son las 00:30 del 27 en Madrid (CET).
    expect(insigniaReciente([insignia({ ganada_en: "2026-10-26T23:30:00Z" })], YO, "2026-11-02")?.dia).toBe("2026-10-27");
  });

  it("del detalle solo pasa texto y número", () => {
    const r = insigniaReciente(
      [insignia({ clave: "primera_distancia", periodo: "carrera-21097", detalle: { deporte: "carrera", metros: 21097, raro: { x: 1 } } })],
      YO,
      "2026-11-02",
    );
    expect(r?.detalle).toEqual({ deporte: "carrera", metros: 21097 });
  });
});

describe("lineasDelGrupo", () => {
  it("lo de los compañeros, como mucho tres", () => {
    const feed = [fila({ es_mio: true }), fila({}), fila({}), fila({}), fila({})];
    const r = lineasDelGrupo(feed);
    expect(r).toHaveLength(3);
    expect(r.every((f) => !f.es_mio)).toBe(true);
  });
});

describe("inicialesDe", () => {
  it("dos letras del nombre", () => {
    expect(inicialesDe("Ana G.")).toBe("AG");
    expect(inicialesDe("lucía")).toBe("L");
    expect(inicialesDe("")).toBe("?");
  });
});

describe("el grupo ese día", () => {
  it("solo de hoy hacia atrás y dentro del feed", () => {
    expect(diaConGrupo("2026-11-02", "2026-11-02")).toBe(true);
    expect(diaConGrupo("2026-11-03", "2026-11-02")).toBe(false);
    expect(diaConGrupo("2026-07-01", "2026-11-02")).toBe(false);
  });

  it("el cursor arranca justo encima del día pedido", () => {
    expect(cursorDesdeElDia("2026-11-02", "2026-11-02")).toBeNull();
    const c = cursorDesdeElDia("2026-10-30", "2026-11-02")!;
    // Por encima de todo lo del 30 (insignias «|4» incluidas) y por debajo del 31.
    expect(c > "2026-10-30|4|insignia|zzz").toBe(true);
    expect(c < "2026-10-31|0").toBe(true);
  });

  it("compañeros sin repetir, sin él y sin insignias", () => {
    const feed = [
      fila({ athlete_id: "a-1", nombre: "Ana G." }),
      fila({ athlete_id: "a-1", nombre: "Ana G.", deporte: "natacion" }),
      fila({ athlete_id: YO, es_mio: true }),
      fila({ athlete_id: "a-2", nombre: "Luis M.", item_tipo: "insignia" }),
      fila({ athlete_id: "a-3", nombre: "Marta P.", dia: "2026-11-01" }),
      fila({ athlete_id: "a-4", nombre: "Lucía R.", item_tipo: "actividad", deporte: "ciclismo" }),
    ];
    expect(companerosDelDia(feed, "2026-11-02")).toEqual([
      { athleteId: "a-1", nombre: "Ana G.", deporte: "carrera" },
      { athleteId: "a-4", nombre: "Lucía R.", deporte: "ciclismo" },
    ]);
  });

  it("la frase", () => {
    const p = (n: string) => ({ nombre: n });
    expect(nombresEnFrase([p("Ana G.")])).toBe("Ana G.");
    expect(nombresEnFrase([p("Ana G."), p("Luis M.")])).toBe("Ana G. y Luis M.");
    expect(nombresEnFrase([p("Ana G."), p("Luis M."), p("Marta P."), p("Lucía R.")])).toBe("Ana G., Luis M. y 2 más");
    expect(nombresEnFrase([p("Ana G."), p("Luis M."), p("Marta P.")], 3)).toBe("Ana G., Luis M. y Marta P.");
    expect(fraseDelGrupoEseDia([p("Ana G.")], "2026-11-02", "2026-11-02")).toBe("también ha entrenado hoy");
    expect(fraseDelGrupoEseDia([p("Ana G."), p("Luis M.")], "2026-11-01", "2026-11-02")).toBe("también entrenaron ese día");
  });
});
