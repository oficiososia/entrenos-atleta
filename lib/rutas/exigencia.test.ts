import { describe, expect, it } from "vitest";

import type { WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneRange } from "@/lib/zones";

import { exigenciaPrincipal, exigenciasDeLaSesion } from "./exigencia";

/**
 * Zonas de carrera en segundos por km. `low` es el ritmo MÁS LENTO (número
 * mayor) y `high` el más rápido, igual que en `lib/zones`.
 * Z4 va de 4:00 a 3:40 → medio 3:50/km = 230 s/km.
 */
const ZONAS: ZoneRange[] = [
  { zoneCode: "Z2", label: "Z2", low: 330, high: 300 },
  { zoneCode: "Z4", label: "Z4", low: 240, high: 220 },
  { zoneCode: "Z5", label: "Z5", low: 215, high: 200 },
];

function estructura(steps: WorkoutStructure["steps"]): WorkoutStructure {
  return { version: 1, steps };
}

describe("exigenciasDeLaSesion", () => {
  it("6×3' en Z4 pide un tramo de ~780 m", () => {
    const sesion = estructura([
      { type: "interval", duration_s: 900, target: { zone: "Z1" } },
      {
        type: "repeat",
        reps: 6,
        children: [
          { type: "interval", duration_s: 180, target: { zone: "Z4" } },
          { type: "rest", duration_s: 90 },
        ],
      },
    ]);

    const e = exigenciaPrincipal(sesion, ZONAS);

    // 180 s a 230 s/km = 782 m.
    expect(e).not.toBeNull();
    expect(e!.largoM).toBe(783);
    expect(e!.repeticiones).toBe(6);
    expect(e!.etiqueta).toBe("6×3' en Z4");
    expect(e!.origen).toBe("tiempo");
    expect(e!.pendiente).toEqual({ min: -2, max: 2 });
  });

  it("cuando el entreno viene en metros, no se calcula nada", () => {
    const sesion = estructura([
      {
        type: "repeat",
        reps: 4,
        children: [{ type: "interval", distance_m: 1000, target: { zone: "Z4" } }],
      },
    ]);

    const e = exigenciaPrincipal(sesion, ZONAS)!;
    expect(e.largoM).toBe(1000);
    expect(e.origen).toBe("distancia");
    expect(e.etiqueta).toBe("4×1000 m en Z4");
  });

  it("multiplica las repeticiones anidadas: 2 bloques de 3 son 6", () => {
    const sesion = estructura([
      {
        type: "repeat",
        reps: 2,
        children: [
          {
            type: "repeat",
            reps: 3,
            children: [{ type: "interval", duration_s: 60, target: { zone: "Z5" } }],
          },
        ],
      },
    ]);

    expect(exigenciaPrincipal(sesion, ZONAS)!.repeticiones).toBe(6);
  });

  it("ignora Z1 y Z2: un rodaje suave se hace por donde sea", () => {
    const sesion = estructura([
      { type: "interval", duration_s: 3600, target: { zone: "Z2" } },
    ]);
    // Pedir un llano de 12 km para un rodaje dejaría al atleta sin nada.
    expect(exigenciasDeLaSesion(sesion, ZONAS)).toHaveLength(0);
  });

  it("manda el tramo más largo: si cabe el peor, caben los demás", () => {
    const sesion = estructura([
      { type: "interval", duration_s: 60, target: { zone: "Z5" } },
      { type: "interval", duration_s: 300, target: { zone: "Z4" } },
    ]);

    expect(exigenciaPrincipal(sesion, ZONAS)!.etiqueta).toBe("5' en Z4");
  });

  it("descansos y rampas no piden terreno", () => {
    const sesion = estructura([
      { type: "rest", duration_s: 600 },
      { type: "ramp", duration_s: 300, ramp_from: { zone: "Z2" }, ramp_to: { zone: "Z4" } },
    ]);
    expect(exigenciasDeLaSesion(sesion, ZONAS)).toHaveLength(0);
  });
});

describe("la pendiente sale del modificador que ya escribe el entrenador", () => {
  function conModifier(modifier: string) {
    return exigenciaPrincipal(
      estructura([
        { type: "interval", duration_s: 180, target: { zone: "Z4", modifier } },
      ]),
      ZONAS,
    )!.pendiente;
  }

  it("«cuesta» pide rampa, no llano", () => {
    expect(conModifier("cuesta, de pie")).toEqual({ min: 3, max: 12 });
  });

  it("«cuesta 5-7%» usa ESE rango y no uno inventado", () => {
    expect(conModifier("cuesta 5-7%")).toEqual({ min: 5, max: 7 });
  });

  it("un modificador que no habla de terreno deja el llano", () => {
    expect(conModifier("al 100%")).toEqual({ min: -2, max: 2 });
  });
});

describe("la mina de las dos monedas", () => {
  it("rechaza las zonas de CICLISMO, que vienen en W/kg y no en s/km", () => {
    // `ZoneRange` se usa con dos unidades y ambas son `number`. Z4 de bici es
    // ~4 W/kg: sin guardia, 180 s / 4 × 1000 daría un tramo de 45 km.
    const bici: ZoneRange[] = [{ zoneCode: "Z4", label: "Z4", low: 3.8, high: 4.2 }];
    const sesion = estructura([
      { type: "interval", duration_s: 180, target: { zone: "Z4" } },
    ]);

    expect(exigenciasDeLaSesion(sesion, bici)).toHaveLength(0);
  });

  it("acepta un ritmo lento pero humano (andando, 12:00/km)", () => {
    const lento: ZoneRange[] = [{ zoneCode: "Z4", label: "Z4", low: 730, high: 710 }];
    const sesion = estructura([
      { type: "interval", duration_s: 720, target: { zone: "Z4" } },
    ]);
    expect(exigenciasDeLaSesion(sesion, lento)).toHaveLength(1);
  });
});

describe("sin ritmo del atleta", () => {
  it("descarta en vez de inventarse una velocidad", () => {
    const sesion = estructura([
      { type: "interval", duration_s: 180, target: { zone: "Z4" } },
    ]);
    // Un tramo de la longitud equivocada es peor que no proponer ninguno.
    expect(exigenciasDeLaSesion(sesion, [])).toHaveLength(0);
  });

  it("pero si viene en metros, sigue valiendo sin zonas", () => {
    const sesion = estructura([
      { type: "interval", distance_m: 800, target: { zone: "Z4" } },
    ]);
    expect(exigenciasDeLaSesion(sesion, [])).toHaveLength(1);
  });
});
