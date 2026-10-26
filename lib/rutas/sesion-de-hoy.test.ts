import { describe, expect, it } from "vitest";

import type { WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneRange } from "@/lib/zones";

import { loQuePideLaSesion } from "./sesion-de-hoy";

const estructura = (steps: WorkoutStructure["steps"]): WorkoutStructure => ({ steps }) as WorkoutStructure;

/** Ritmos de carrera en s/km: Z1 6:00, Z4 4:00. */
const ZONAS_CARRERA = [
  { zoneCode: "Z1", low: 380, high: 340 },
  { zoneCode: "Z4", low: 250, high: 230 },
] as unknown as ZoneRange[];

describe("loQuePideLaSesion — bici", () => {
  it("con distancias, la ruta y los tramos salen aunque las zonas vayan en vatios", () => {
    const r = loQuePideLaSesion({
      deporte: "bici",
      estructura: estructura([
        { type: "interval", distance_m: 20_000, target: { zone: "Z2" } },
        { type: "repeat", reps: 3, children: [{ type: "interval", distance_m: 3_000, target: { zone: "Z4", modifier: "subida" } }] },
      ] as WorkoutStructure["steps"]),
      descripcion: "",
      distanciaPlanificadaM: null,
      zonasDeRitmo: [],
    });
    expect(r.objetivo?.metros).toBe(29_000);
    expect(r.exigencia).toMatchObject({ repeticiones: 3, largoM: 3_000, pendiente: { min: 3, max: 12 } });
    expect(r.aviso).toBeNull();
  });

  it("todo en minutos: no se inventa la distancia y se dice por qué", () => {
    const r = loQuePideLaSesion({
      deporte: "bici",
      estructura: estructura([
        { type: "interval", duration_s: 1_800, target: { zone: "Z2" } },
        { type: "repeat", reps: 4, children: [{ type: "interval", duration_s: 480, target: { zone: "Z4" } }] },
      ] as WorkoutStructure["steps"]),
      descripcion: "",
      distanciaPlanificadaM: null,
      zonasDeRitmo: [],
    });
    expect(r.objetivo).toBeNull();
    expect(r.exigencia).toBeNull();
    expect(r.aviso).toMatch(/vatios/);
    expect(r.aviso).toMatch(/arriba/);
  });

  it("en minutos pero con la distancia planificada: sale la ruta y avisa de las series", () => {
    const r = loQuePideLaSesion({
      deporte: "bici",
      estructura: estructura([
        { type: "repeat", reps: 4, children: [{ type: "interval", duration_s: 480, target: { zone: "Z4" } }] },
      ] as WorkoutStructure["steps"]),
      descripcion: "",
      distanciaPlanificadaM: 60_000,
      zonasDeRitmo: [],
    });
    expect(r.objetivo).toEqual({ metros: 60_000, origen: "distancia", segundosSinConvertir: 0 });
    expect(r.exigencia).toBeNull();
    expect(r.aviso).toMatch(/series de hoy van en minutos/);
  });

  it("un «Libre» sin estructura se lee de su texto", () => {
    const r = loQuePideLaSesion({
      deporte: "bici",
      estructura: null,
      descripcion: "60km Z2",
      distanciaPlanificadaM: null,
      zonasDeRitmo: [],
    });
    expect(r.objetivo?.metros).toBe(60_000);
  });
});

describe("loQuePideLaSesion — carrera", () => {
  it("los minutos se pasan a metros con su ritmo", () => {
    const r = loQuePideLaSesion({
      deporte: "carrera",
      estructura: estructura([
        { type: "repeat", reps: 6, children: [{ type: "interval", duration_s: 180, target: { zone: "Z4" } }] },
      ] as WorkoutStructure["steps"]),
      descripcion: "",
      distanciaPlanificadaM: null,
      zonasDeRitmo: ZONAS_CARRERA,
    });
    expect(r.exigencia).toMatchObject({ repeticiones: 6, largoM: 750, origen: "tiempo" });
    expect(r.aviso).toBeNull();
  });

  it("sin ritmo, lo dice y manda ARRIBA, que es donde está el campo", () => {
    const r = loQuePideLaSesion({
      deporte: "carrera",
      estructura: estructura([{ type: "interval", duration_s: 1_800, target: { zone: "Z2" } }] as WorkoutStructure["steps"]),
      descripcion: "",
      distanciaPlanificadaM: null,
      zonasDeRitmo: [],
    });
    expect(r.objetivo).toBeNull();
    expect(r.aviso).toMatch(/Escribe arriba/);
  });
});
