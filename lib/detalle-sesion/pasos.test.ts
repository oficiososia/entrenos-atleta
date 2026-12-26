import { describe, expect, it } from "vitest";

import type { WorkoutStructure } from "@/lib/workouts/structure";

import { conGuion, distanciaDelPaso, duracionAlMinuto,
  duracionDelPaso, pasoPorClave, pasosDeLaFicha } from "./pasos";

const UMBRAL: WorkoutStructure = {
  version: 1,
  steps: [
    { type: "interval", duration_s: 900, target: { zone: "Z2" } },
    {
      type: "repeat",
      reps: 3,
      children: [
        { type: "interval", duration_s: 600, target: { zone: "Z4", modifier: "de pie" } },
        { type: "rest", duration_s: 300, target: { zone: "Z1" } },
      ],
    },
    { type: "interval", duration_s: 600, target: { zone: "Z1" } },
  ],
};

const RANGOS = { Z1: "< 150 W", Z2: "160–190 W", Z4: "275 – 290 W" };

describe("formato", () => {
  it("los rangos van con guion corto", () => {
    expect(conGuion("275–290 W")).toBe("275-290 W");
    expect(conGuion("4:10 — 4:25 /km")).toBe("4:10-4:25 /km");
    expect(conGuion("< 150 W")).toBe("< 150 W");
  });

  it("la duración dice segundos, minutos u horas", () => {
    expect(duracionDelPaso(45)).toBe("45 s");
    expect(duracionDelPaso(600)).toBe("10 min");
    expect(duracionDelPaso(90)).toBe("1:30 min");
    expect(duracionDelPaso(3540)).toBe("59 min");
    expect(duracionDelPaso(3600)).toBe("1:00 h");
    expect(duracionDelPaso(4200)).toBe("1:10 h");
    expect(duracionDelPaso(5400)).toBe("1:30 h");
    expect(duracionDelPaso(7200)).toBe("2:00 h");
    expect(duracionAlMinuto(2710)).toBe("45 min");
    expect(duracionAlMinuto(4200)).toBe("1:10 h");
  });

  it("la distancia va en metros o en kilómetros", () => {
    expect(distanciaDelPaso(400)).toBe("400 m");
    expect(distanciaDelPaso(1000)).toBe("1 km");
    expect(distanciaDelPaso(1500)).toBe("1,5 km");
    expect(distanciaDelPaso(1500, true)).toBe("1.500 m");
  });
});

describe("pasosDeLaFicha", () => {
  const r = pasosDeLaFicha(UMBRAL, { rangos: RANGOS });

  it("nombra por posición lo suave de los extremos", () => {
    expect(r.filas[0]).toMatchObject({ tipo: "paso", paso: { nombre: "Calentamiento", zona: "Z2", rango: "160-190 W", cantidad: "15 min" } });
    expect(r.filas[2]).toMatchObject({ tipo: "paso", paso: { nombre: "Vuelta a la calma", zona: "Z1", cantidad: "10 min" } });
  });

  it("agrupa la repetición con sus pasos y su detalle", () => {
    const rep = r.filas[1]!;
    expect(rep.tipo).toBe("repeticion");
    if (rep.tipo !== "repeticion") return;
    expect(rep.veces).toBe(3);
    expect(rep.filas.map((f) => (f.tipo === "paso" ? f.paso.nombre : "?"))).toEqual(["Fuerte", "Recuperación"]);
    expect(rep.filas[0]).toMatchObject({ paso: { clave: "1.0", zona: "Z4", rango: "275-290 W", detalle: "de pie" } });
  });

  it("cuenta los pasos distintos, no las vueltas", () => {
    expect(r.cuantos).toBe(4);
  });

  it("despliega el perfil: cada vuelta, sus bloques, y cada bloque sabe su paso", () => {
    expect(r.perfil.bloques).toHaveLength(1 + 3 * 2 + 1);
    expect(new Set(r.perfil.bloques.map((b) => b.clave)).size).toBe(r.perfil.bloques.length);
    const segundo = r.perfil.bloques[3]!;
    expect(segundo.paso).toBe("1.0");
    expect(segundo.etiqueta).toBe("Fuerte, 2 de 3: 10 min, Z4 275-290 W");
    expect(pasoPorClave(r.filas, segundo.paso)?.zona).toBe("Z4");
  });

  it("el descanso es una barra baja y sin zona de color", () => {
    const descanso = r.perfil.bloques[2]!;
    expect(descanso.descanso).toBe(true);
    expect(descanso.zona).toBeNull();
    expect(descanso.alto).toBeLessThan(r.perfil.bloques[1]!.alto);
  });

  it("el eje dice el principio, la mitad y el total", () => {
    expect(r.perfil.eje).toEqual(["0", "35 min", "1:10 h"]);
  });

  it("sin umbral no hay rango, pero la zona sigue escrita", () => {
    const sin = pasosDeLaFicha(UMBRAL);
    expect(sin.filas[0]).toMatchObject({ paso: { zona: "Z2", rango: null } });
  });

  it("mezclando tiempo y distancia no hay eje", () => {
    const mezcla: WorkoutStructure = {
      version: 1,
      steps: [
        { type: "interval", duration_s: 600, target: { zone: "Z2" } },
        { type: "repeat", reps: 6, children: [{ type: "interval", distance_m: 1000, target: { zone: "Z4" } }, { type: "rest", duration_s: 90 }] },
      ],
    };
    const p = pasosDeLaFicha(mezcla);
    expect(p.perfil.eje).toBeNull();
    expect(p.perfil.bloques).toHaveLength(13);
    expect(p.filas[1]).toMatchObject({ tipo: "repeticion", veces: 6 });
  });

  it("una rampa dice de dónde a dónde", () => {
    const rampa: WorkoutStructure = {
      version: 1,
      steps: [{ type: "ramp", duration_s: 300, ramp_from: { zone: "Z2" }, ramp_to: { zone: "Z4" } }],
    };
    const p = pasosDeLaFicha(rampa);
    expect(p.filas[0]).toMatchObject({ paso: { tipo: "rampa", nombre: "Progresivo", zona: "Z2", zonaHasta: "Z4" } });
    expect(p.perfil.bloques[0]!.etiqueta).toBe("Progresivo: 5 min, Z2 a Z4");
  });

  it("con porcentaje y sin zona, el rango es el porcentaje", () => {
    const pct: WorkoutStructure = { version: 1, steps: [{ type: "interval", duration_s: 1200, target: { pct_low: 88, pct_high: 93 } }] };
    expect(pasosDeLaFicha(pct).filas[0]).toMatchObject({ paso: { nombre: "Tramo", zona: null, rango: "88-93 %" } });
  });

  it("una sesión de 30 pasos sale entera", () => {
    const larga: WorkoutStructure = {
      version: 1,
      steps: Array.from({ length: 30 }, (_, i) => ({ type: "interval" as const, duration_s: 120, target: { zone: `Z${(i % 5) + 1}` } })),
    };
    const p = pasosDeLaFicha(larga);
    expect(p.cuantos).toBe(30);
    expect(p.perfil.bloques).toHaveLength(30);
  });

  it("sin estructura, nada", () => {
    expect(pasosDeLaFicha(null)).toEqual({ filas: [], perfil: { bloques: [], eje: null }, cuantos: 0 });
  });
});
