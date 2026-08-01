/**
 * Invariantes del color semántico.
 *
 * Estos tests no comprueban que un color sea "bonito": fijan las propiedades
 * que, al romperse, produjeron el bug que motivó el módulo — cuatro paletas de
 * zona conviviendo, Z3 con tres valores según el fichero, Z5 y Z7 compartiendo
 * rojo, y hex incrustados que el modo oscuro no podía tocar.
 */

import { describe, expect, it } from "vitest";

import {
  DISCIPLINE_BG,
  DISCIPLINE_TEXT,
  ZONE_CODES,
  disciplineColor,
  stravaBucketColor,
  stravaBucketToZone,
  zoneColor,
  zoneFgColor,
  type DisciplineCode,
} from "./tokens";

/** Cualquier hex de 3, 4, 6 u 8 dígitos. */
const HEX = /#[0-9a-fA-F]{3,8}\b/;

describe("zoneColor", () => {
  it("da una variable distinta a cada una de las 8 zonas", () => {
    const colors = ZONE_CODES.map(zoneColor);
    expect(new Set(colors).size).toBe(ZONE_CODES.length);
  });

  it("cubre las 8 zonas — Z8 existe (antes no)", () => {
    expect(ZONE_CODES).toHaveLength(8);
    expect(zoneColor("Z8")).toBe("var(--zone-z8)");
  });

  it("nunca devuelve un hex: el modo oscuro lo resuelve el CSS", () => {
    for (const z of ZONE_CODES) {
      expect(zoneColor(z)).not.toMatch(HEX);
      expect(zoneFgColor(z)).not.toMatch(HEX);
    }
    expect(zoneColor(null)).not.toMatch(HEX);
    expect(zoneColor("Z99")).not.toMatch(HEX);
  });

  it("acepta el código en minúscula igual que en mayúscula", () => {
    expect(zoneColor("z4")).toBe(zoneColor("Z4"));
    expect(zoneFgColor("z4")).toBe(zoneFgColor("Z4"));
  });

  it("cae a Z1 —la más neutra— ante null, vacío o zona desconocida", () => {
    const z1 = zoneColor("Z1");
    expect(zoneColor(null)).toBe(z1);
    expect(zoneColor(undefined)).toBe(z1);
    expect(zoneColor("")).toBe(z1);
    expect(zoneColor("Z0")).toBe(z1);
    expect(zoneColor("Z9")).toBe(z1);
    expect(zoneColor("umbral")).toBe(z1);
  });

  it("empareja cada zona con su tinta: mismo sufijo, token distinto", () => {
    for (const z of ZONE_CODES) {
      const bg = zoneColor(z);
      const fg = zoneFgColor(z);
      expect(fg).toBe(bg.replace(/\)$/, "-fg)"));
      expect(fg).not.toBe(bg);
    }
  });
});

describe("stravaBucketToZone", () => {
  it("mapea los 5 buckets de FC a Z1–Z5 por significado de intensidad", () => {
    // recuperación · fondo · tempo · umbral · anaeróbico
    expect([0, 1, 2, 3, 4].map((i) => stravaBucketToZone(i, 5))).toEqual([
      "Z1",
      "Z2",
      "Z3",
      "Z4",
      "Z5",
    ]);
  });

  it("mapea los 7 buckets de potencia (Coggan) a Z1–Z7", () => {
    // recuperación · fondo · tempo · umbral · VO2máx · anaeróbico · neuromuscular
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => stravaBucketToZone(i, 7))).toEqual([
      "Z1",
      "Z2",
      "Z3",
      "Z4",
      "Z5",
      "Z6",
      "Z7",
    ]);
  });

  it("pone el umbral en Z4 en AMBOS modelos — es el mismo esfuerzo", () => {
    // El bug original: el mismo umbral salía verde en una app y ámbar en otra.
    expect(stravaBucketToZone(3, 5)).toBe("Z4");
    expect(stravaBucketToZone(3, 7)).toBe("Z4");
    expect(stravaBucketColor(3, 5)).toBe(stravaBucketColor(3, 7));
  });

  it("no inventa zonas que Strava no distingue", () => {
    // FC se queda en Z5; potencia en Z7. Z8 no tiene equivalente en ninguno.
    const hr = [0, 1, 2, 3, 4].map((i) => stravaBucketToZone(i, 5));
    const power = [0, 1, 2, 3, 4, 5, 6].map((i) => stravaBucketToZone(i, 7));
    expect(hr).not.toContain("Z8");
    expect(power).not.toContain("Z8");
    expect(hr.filter((z) => ["Z6", "Z7"].includes(z))).toHaveLength(0);
  });

  it("no revienta con un modelo de tamaño desconocido", () => {
    for (const total of [0, 1, 2, 3, 4, 6, 8, 12, 100]) {
      for (const i of [0, Math.floor(total / 2), Math.max(total - 1, 0)]) {
        const zone = stravaBucketToZone(i, total);
        expect(ZONE_CODES).toContain(zone);
        expect(stravaBucketColor(i, total)).not.toMatch(HEX);
      }
    }
  });

  it("reparte un modelo desconocido sobre las 8 zonas conservando el orden", () => {
    const zones = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) =>
      stravaBucketToZone(i, 10),
    );
    const idx = zones.map((z) => ZONE_CODES.indexOf(z));
    // Monótono no decreciente: más bucket = más intensidad, nunca al revés.
    for (let i = 1; i < idx.length; i++) {
      expect(idx[i]).toBeGreaterThanOrEqual(idx[i - 1]);
    }
    expect(zones[0]).toBe("Z1");
    expect(zones[zones.length - 1]).toBe("Z8");
  });

  it("recorta índices fuera de rango en vez de devolver undefined", () => {
    expect(stravaBucketToZone(-5, 5)).toBe("Z1");
    expect(stravaBucketToZone(99, 5)).toBe("Z5");
    expect(stravaBucketToZone(99, 7)).toBe("Z7");
    expect(stravaBucketToZone(-1, 7)).toBe("Z1");
  });
});

describe("disciplinas", () => {
  const ALL: DisciplineCode[] = ["natacion", "ciclismo", "carrera"];

  it("da un color propio a cada disciplina, sin hex", () => {
    const colors = ALL.map(disciplineColor);
    expect(new Set(colors).size).toBe(ALL.length);
    for (const c of colors) expect(c).not.toMatch(HEX);
  });

  it("cae a un neutro del sistema cuando no hay disciplina", () => {
    expect(disciplineColor(null)).toBe("var(--color-fg-muted)");
    expect(disciplineColor(undefined)).toBe("var(--color-fg-muted)");
  });

  it("expone clases Tailwind por disciplina, distintas y sin hex", () => {
    for (const map of [DISCIPLINE_TEXT, DISCIPLINE_BG]) {
      const values = ALL.map((d) => map[d]);
      expect(new Set(values).size).toBe(ALL.length);
      for (const v of values) expect(v).not.toMatch(HEX);
    }
  });

  it("la bici NO comparte tinta con la marca ni con una zona", () => {
    // Regresión: el naranja de marca hacía de marca, de bici y de Z6 a la vez.
    const bici = disciplineColor("ciclismo");
    expect(bici).not.toContain("brand");
    expect(bici).not.toContain("zone");
    expect(bici).not.toContain("strava");
  });
});
