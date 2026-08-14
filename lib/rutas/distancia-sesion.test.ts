import { describe, expect, it } from "vitest";

import type { WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneRange } from "@/lib/zones";

import { distanciaObjetivo } from "./distancia-sesion";

/** Ritmos en s/km: Z1 6:00, Z2 5:15, Z4 3:50. */
const ZONAS: ZoneRange[] = [
  { zoneCode: "Z1", label: "Z1", low: 375, high: 345 },
  { zoneCode: "Z2", label: "Z2", low: 330, high: 300 },
  { zoneCode: "Z4", label: "Z4", low: 240, high: 220 },
];

const estructura = (steps: WorkoutStructure["steps"]): WorkoutStructure => ({
  version: 1,
  steps,
});

describe("distanciaObjetivo", () => {
  it("una sesión entera en minutos sale en metros", () => {
    // 15' Z2 + 6×(3' Z4 + 90'' descanso) + 10' Z2
    const sesion = estructura([
      { type: "interval", duration_s: 900, target: { zone: "Z2" } },
      {
        type: "repeat",
        reps: 6,
        children: [
          { type: "interval", duration_s: 180, target: { zone: "Z4" } },
          { type: "rest", duration_s: 90 },
        ],
      },
      { type: "interval", duration_s: 600, target: { zone: "Z2" } },
    ]);

    const d = distanciaObjetivo(sesion, ZONAS)!;

    // 900/315*1000 = 2857 · 6×(180/230*1000=783) = 4698 · 6×(90/360*1000=250) = 1500
    // 600/315*1000 = 1905  →  10.960 m
    expect(d.metros).toBe(10_960);
    expect(d.origen).toBe("tiempo");
    expect(d.segundosSinConvertir).toBe(0);
  });

  it("los descansos CUENTAN: un descanso no es estar parado", () => {
    const conDescanso = estructura([
      { type: "interval", duration_s: 180, target: { zone: "Z4" } },
      { type: "rest", duration_s: 180 },
    ]);
    const sinDescanso = estructura([
      { type: "interval", duration_s: 180, target: { zone: "Z4" } },
    ]);

    // Si el descanso contara cero, el bucle saldría corto y el atleta
    // terminaría lejos de casa.
    expect(distanciaObjetivo(conDescanso, ZONAS)!.metros).toBeGreaterThan(
      distanciaObjetivo(sinDescanso, ZONAS)!.metros,
    );
  });

  it("lo prescrito en metros se suma tal cual", () => {
    const sesion = estructura([
      { type: "repeat", reps: 4, children: [{ type: "interval", distance_m: 1000, target: { zone: "Z4" } }] },
    ]);

    const d = distanciaObjetivo(sesion, ZONAS)!;
    expect(d.metros).toBe(4000);
    expect(d.origen).toBe("distancia");
  });

  it("mezclando metros y minutos, lo dice", () => {
    const sesion = estructura([
      { type: "interval", distance_m: 2000, target: { zone: "Z2" } },
      { type: "interval", duration_s: 600, target: { zone: "Z2" } },
    ]);
    expect(distanciaObjetivo(sesion, ZONAS)!.origen).toBe("mixto");
  });

  it("multiplica bien las repeticiones anidadas", () => {
    const sesion = estructura([
      {
        type: "repeat",
        reps: 2,
        children: [
          { type: "repeat", reps: 3, children: [{ type: "interval", distance_m: 400, target: { zone: "Z4" } }] },
        ],
      },
    ]);
    expect(distanciaObjetivo(sesion, ZONAS)!.metros).toBe(2400);
  });

  it("sin ritmo para una zona, avisa de los segundos que no pudo convertir", () => {
    const sesion = estructura([
      { type: "interval", distance_m: 1000, target: { zone: "Z4" } },
      { type: "interval", duration_s: 600, target: { zone: "Z7" } },
    ]);

    const d = distanciaObjetivo(sesion, ZONAS)!;
    // No se inventa una velocidad: se suma lo que se sabe y se dice qué falta.
    expect(d.metros).toBe(1000);
    expect(d.segundosSinConvertir).toBe(600);
  });

  it("rechaza las zonas de ciclismo, que están en W/kg", () => {
    const bici: ZoneRange[] = [{ zoneCode: "Z4", label: "Z4", low: 3.8, high: 4.2 }];
    const sesion = estructura([
      { type: "interval", duration_s: 3600, target: { zone: "Z4" } },
    ]);

    // 3600/4*1000 serían 900 km. El guardia de `exigencia.ts` lo impide.
    expect(distanciaObjetivo(sesion, bici)).toBeNull();
  });

  it("sin estructura no hay objetivo", () => {
    expect(distanciaObjetivo(null, ZONAS)).toBeNull();
    expect(distanciaObjetivo(estructura([]), ZONAS)).toBeNull();
  });
});
