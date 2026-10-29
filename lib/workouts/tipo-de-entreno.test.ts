/**
 * Sesiones REALES del calendario (leídas el 29-oct-2026, solo lectura): la
 * cuenta demo (`atleta.demo@entrenos.test`) y la atleta de prueba
 * (`carla.prueba@entrenos.test`). El texto es el de su fila tal cual (el
 * cuerpo del Libre, sin la cabecera «Carrera»), y la duración la planificada.
 */
import { describe, expect, it } from "vitest";

import { parseWorkoutDescription } from "./parser";
import { tipoDeEntreno, tipoDelEntrenador, tituloConTipo, type TipoDeEntreno } from "./tipo-de-entreno";
import type { DisciplineCode } from "./stringify";

type Caso = [quien: string, disciplina: DisciplineCode, texto: string, duracionS: number | null, esperado: TipoDeEntreno | null];

const REALES: Caso[] = [
  // ── Carrera ──
  ["demo 25-oct", "carrera", "65'Z1", 3900, "Rodaje"],
  ["demo 26-oct", "carrera", "45'Z1", 2700, "Rodaje"],
  ["demo 28-oct", "carrera", "12' Z1\n4x30\" Progresivos\n2x(3x100Z8 r=2')R=5'Z1\n2x2'Z6/2' suaves\n10' suaves", 3690, "Series"],
  ["demo 30-oct", "carrera", "6x40\" Progresivos", 3120, "Rodaje con activación"],
  ["demo 1-nov", "carrera", "rodaje por terreno ondulado", 4200, "Rodaje"],
  ["carla 8-oct", "carrera", "Rodaje 50' Z2", 3000, "Rodaje"],
  ["carla 12-oct (la de la captura)", "carrera", "Rodaje 40' Z1-Z2 + 6 rectas", 2700, "Rodaje con activación"],
  ["carla 3-nov", "carrera", "Rodaje 45' Z2 + 6 rectas", 2700, "Rodaje con activación"],
  ["carla 5-nov", "carrera", "carrera Z2 suave", 3600, "Rodaje"],
  ["carla 8-nov", "carrera", "Tirada larga 1h15 Z2", 4500, "Rodaje largo"],
  ["carla 10-nov", "carrera", "16'Z1 4x40\" PROG 3x1'Z5/1'Z1/1'Z6/1'Z1/30\"Z7/1'Z1 10'Z1", 3000, "Series"],
  ["carla 22-nov", "carrera", "70'Z1", 4200, "Rodaje"],
  // ── Ciclismo ──
  ["demo 27-oct", "ciclismo", "100'Z1", 6000, "Rodaje"],
  ["demo 29-oct", "ciclismo", "2x(6x10\" ALL OUT)", 5160, "Rodaje con activación"],
  ["demo 31-oct", "ciclismo", "180'Z1", 10800, "Rodaje largo"],
  ["carla 5-oct", "ciclismo", "Bici 1h30 Z2 en llano", 5400, "Rodaje"],
  ["carla 10-oct", "ciclismo", "Rodillo 1h: 3x10' Z3 r5'", 3600, "Series"],
  ["carla 7-nov", "ciclismo", "Rodaje largo 2h30 Z2 en llano", 9000, "Rodaje largo"],
  ["carla 12-nov", "ciclismo", "4x22' faciles.", 6000, "Rodaje"],
  ["carla 14-nov", "ciclismo", "170'Z1", 10200, "Rodaje largo"],
  ["demo 19-oct (catálogo)", "ciclismo", "10’PZ4/bajada; 7’ prog PZ4-PZ5/bajada; 5’PZ5/bajada; 3’PZ6/bajada; 1’all out", null, "Series"],
  ["demo 2-nov (catálogo)", "ciclismo", "8x2’ progresivo PZ5 a PZ6 cuesta 5-7% r= bajada", null, "Series"],
  // ── Natación ──
  ["carla 6-oct", "natacion", "400 suave + 10x100 Z3 r20\" + 200 suave", 3000, "Series"],
  ["carla 5-nov", "natacion", "Nado 2.500 m: 10x100 Z3 r20\"", 3000, "Series"],
  ["carla 11-oct", "natacion", "Nado continuo 2.000 m Z2", 2400, null],
  ["carla 2-nov (catálogo)", "natacion", "7x300/15\" Z2 BR PA", 3000, null],
  ["demo 19-oct (catálogo)", "natacion", "4275m continuo Z1", null, null],
  ["demo 26-oct", "natacion", "6x100/10\" AL Z1\n3x200/20\". 100X-100C3C5\n8x75/10\" 25 Pn estilos - 50 Z1\n6x100/15\" 50PROG 1-3 / 50Z1\n200 Z1", 3117, null],
  ["demo 29-oct", "natacion", "2x200/20\" pa tubo\n2x\n4x25/20\" AL OND SUB\n2x100/10\" VML\n200/20\" resp c3/c5\n6x50/10\" 1Z1-1PROGZ3\n-----\n12x75/10\" Z2\n-----\n200Z1", 3189, null],
  ["demo 30-oct", "natacion", "2x400/20\" 100Z1-100 (puños-ok-manos-prog)-100Z1-100RESC C3-C5.\n2x200/15\" AL 75Z1-25PROG\n2x100/15\" 5CL PROOG - 5CLZ1\n-----\n3x\n4x25/15\"Z8\n2x100/10\" BR\n4x25/10\" PN pos.\n200 TUBO pa\n-----\n200Z1", 3374, null],
  ["carla 12-nov", "natacion", "12x50/10\" 12,5 X- 37,5 Z1 4M-4ESP-4BZ 2x300/10 MAT CRUZ 12x50/10\" 25TCA - 25Z1 4 recobro tocando cabeza 4 recobro tocando agua 4 recobro brazo estirado 8x50/10\" PROG 1-3 2x300/10 MAT CRUZ", 2496, null],
];

describe("tipoDeEntreno — sesiones reales", () => {
  it.each(REALES)("%s · %s · %j", (_q, disciplina, texto, duracionPlanS, esperado) => {
    expect(tipoDeEntreno({ disciplina, texto, duracionPlanS })).toBe(esperado);
  });

  it("del catálogo: la estructura guardada manda", () => {
    const structure = parseWorkoutDescription("8x2’ progresivo PZ5 a PZ6 cuesta 5-7% r= bajada", "ciclismo").structure;
    expect(tipoDeEntreno({ disciplina: "ciclismo", structure })).toBe("Series");
  });

  it("fuerza: «Fuerza», venga del hueco o del Libre", () => {
    expect(tipoDeEntreno({ disciplina: null, tipoSesion: "gym" })).toBe("Fuerza");
    expect(tipoDeEntreno({ disciplina: null, esFuerza: true, texto: "Trabajo acumulado: Peso muerto" })).toBe("Fuerza");
  });

  it("lo que dijo el entrenador va antes que lo deducido", () => {
    expect(tipoDeEntreno({ disciplina: "carrera", tipoSesion: "larga", texto: "45'Z1", duracionPlanS: 2700 })).toBe("Rodaje largo");
    expect(tipoDeEntreno({ disciplina: "carrera", tipoSesion: "series", texto: "45'Z1" })).toBe("Series");
  });

  it("en natación «suave» y «larga» no se traducen a rodaje", () => {
    expect(tipoDelEntrenador("suave", "natacion")).toBeNull();
    expect(tipoDelEntrenador("larga", "natacion")).toBeNull();
    expect(tipoDelEntrenador("tecnica", "natacion")).toBe("Técnica");
  });

  it("sin nada que leer, sin tipo", () => {
    expect(tipoDeEntreno({ disciplina: "carrera" })).toBeNull();
    expect(tipoDeEntreno({ disciplina: "carrera", texto: "Lo que te pida el cuerpo" })).toBeNull();
    expect(tipoDeEntreno({ disciplina: null, texto: "45'Z1" })).toBeNull();
  });

  it("el largo por la duración: carrera desde 75', bici desde 2 h 30", () => {
    expect(tipoDeEntreno({ disciplina: "carrera", texto: "75'Z1" })).toBe("Rodaje largo");
    expect(tipoDeEntreno({ disciplina: "carrera", texto: "74'Z1" })).toBe("Rodaje");
    expect(tipoDeEntreno({ disciplina: "ciclismo", texto: "150'Z2" })).toBe("Rodaje largo");
  });

  it("muchas rectas ya no son activación: son series", () => {
    expect(tipoDeEntreno({ disciplina: "carrera", texto: "20x60\" Z6", duracionPlanS: 2400 })).toBe("Series");
  });
});

describe("tituloConTipo", () => {
  it("«Carrera» → «Carrera · Series»; si ya lo dice o no hay tipo, igual", () => {
    expect(tituloConTipo("Carrera", "Series")).toBe("Carrera · Series");
    expect(tituloConTipo("Carrera · Rodaje largo", "Rodaje largo")).toBe("Carrera · Rodaje largo");
    expect(tituloConTipo("Fuerza", "Fuerza")).toBe("Fuerza");
    expect(tituloConTipo("Natación", null)).toBe("Natación");
  });
});
