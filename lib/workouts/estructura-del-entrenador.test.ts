import { describe, expect, it } from "vitest";

import { estimatePlannedTss } from "@/lib/actividades/metrics";
import { stringifyStructure } from "@/lib/workouts/stringify";
import { isValidStructure } from "@/lib/workouts/structure";

/**
 * La estructura la ESCRIBE el entrenador (entrenos-online) y aquí solo se lee.
 * Hasta el lote A3 el esquema de este repo era una copia vieja y `.strict()`:
 * cualquier campo que el entrenador hubiera añadido después (`target.metric`,
 * `stroke`, `mode`, `equipment`, `progression`, `pool_length_m`, el descanso
 * sin medida) hacía que `isValidStructure` dijera NO. Medido el 2026-10-11:
 * 371 de 3.416 estructuras y 459 asignaciones. Para el atleta esos entrenos
 * no tenían TSS planeado (ni proyección de carga) y se pintaban con la
 * descripción en vez de con la estructura.
 *
 * Los casos son filas reales de la base compartida.
 */
const SIN = { ftpWatts: null, thresholdHr: null, maxHr: null, thresholdPaceSPerKm: null, cssSwimSPer100m: null };

describe("estructuras tal como las guarda el entrenador", () => {
  // «50’ PZ4, subiendo puerto» — zona de POTENCIA (`metric: "power"`).
  const puerto = {
    version: 1,
    steps: [
      { type: "interval", duration_s: 3000, note: "subiendo puerto", target: { zone: "Z4", metric: "power" } },
    ],
  };

  it("una zona de potencia es una estructura válida", () => {
    expect(isValidStructure(puerto)).toBe(true);
  });

  it("se le estima el TSS planeado (antes salía null y faltaba en la proyección)", () => {
    expect(isValidStructure(puerto) && estimatePlannedTss(puerto, "ciclismo", SIN)).toBeGreaterThan(0);
  });

  it("al pintarla conserva la P de potencia y la nota", () => {
    const texto = isValidStructure(puerto) ? stringifyStructure(puerto, "ciclismo") : "";
    expect(texto).toContain("PZ4");
    expect(texto).toContain("subiendo puerto");
  });

  it("natación con estilo y material: válida, y el material no se calla", () => {
    const nado = {
      version: 1,
      pool_length_m: 25,
      steps: [
        {
          type: "repeat",
          reps: 4,
          children: [
            { type: "interval", distance_m: 100, target: { zone: "Z2" }, stroke: "braza", equipment: ["palas"] },
            { type: "rest", duration_s: 15 },
          ],
        },
      ],
    };
    expect(isValidStructure(nado)).toBe(true);
    const texto = isValidStructure(nado) ? stringifyStructure(nado, "natacion") : "";
    // `BZ` = braza, `PA` = palas: sus siglas.
    expect(texto).toBe('4x100Z2 BZ PA r=15"');
  });

  it("un descanso abierto (sin medida) es válido; con las dos medidas no", () => {
    const abierto = { version: 1, steps: [{ type: "rest", note: "la bajada" }] };
    const doble = { version: 1, steps: [{ type: "rest", duration_s: 60, distance_m: 100 }] };
    expect(isValidStructure(abierto)).toBe(true);
    expect(isValidStructure(doble)).toBe(false);
  });
});
