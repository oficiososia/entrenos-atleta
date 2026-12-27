import { describe, expect, it } from "vitest";

import { estadoDeLaForma, formaHasta } from "./datos-de-la-forma";
import type { SesionDeLosDatos } from "./resumen-semanal";

/** Un sábado: la semana es del 21 al 27; la anterior, del 14 al 20. */
const HOY = "2026-12-26";
const tramo = (ultima: string) => ({ primera: "2026-01-05", ultima });
const hecha = (dia: string): SesionDeLosDatos => ({ scheduled_date: dia, status: "completed", compliance: "ok" });
const marcada = (dia: string): SesionDeLosDatos => ({ scheduled_date: dia, status: "completed", compliance: "hecho" });
const omitida = (dia: string): SesionDeLosDatos => ({ scheduled_date: dia, status: "skipped", compliance: "missed" });
const enDuda = (dia: string): SesionDeLosDatos => ({ scheduled_date: dia, status: "planned", compliance: "sin-dato" });
const porHacer = (dia: string): SesionDeLosDatos => ({ scheduled_date: dia, status: "planned", compliance: "pending" });

const hasta = (ultima: string | null | undefined, sesiones: SesionDeLosDatos[] = [], serie?: { date: string; tss: number }[]) =>
  formaHasta(estadoDeLaForma({ hoy: HOY, tramo: ultima ? tramo(ultima) : (ultima as null | undefined), sesiones, serie }));

describe("la forma llega a hoy", () => {
  it("con actividad de hoy, o tras uno o dos días enteros parado (hoy no ha acabado)", () => {
    expect(hasta("2026-12-26")).toBeNull();
    expect(hasta("2026-12-24")).toBeNull();
    expect(hasta("2026-12-23")).toBeNull();
  });

  it("con descanso del plan: sus semanas tienen sesiones y ninguna está en duda", () => {
    expect(hasta("2026-12-21", [hecha("2026-12-21"), porHacer("2026-12-27")])).toBeNull();
    // El silencio viene de la semana pasada, que también tenía plan.
    expect(hasta("2026-12-19", [hecha("2026-12-19"), porHacer("2026-12-27")])).toBeNull();
  });

  it("si el atleta ha marcado lo que tocaba, hecho u omitido", () => {
    expect(hasta("2026-12-15", [hecha("2026-12-15"), marcada("2026-12-22"), omitida("2026-12-25")])).toBeNull();
    // Quien nunca graba y lo marca todo.
    expect(hasta(null, [marcada("2026-12-23"), marcada("2026-12-25")])).toBeNull();
  });

  it("sin nada de nada: no hay forma que cortar", () => {
    expect(hasta(null)).toBeNull();
    expect(estadoDeLaForma({ hoy: HOY, tramo: null, sesiones: [enDuda("2026-12-22")] })).toEqual({ tipo: "ninguna" });
  });
});

describe("la forma acaba en el último día que se sabe", () => {
  it("con una sesión en duda, aunque solo sea de ayer", () => {
    expect(hasta("2026-12-24", [hecha("2026-12-24"), enDuda("2026-12-25")])).toBe("2026-12-24");
  });

  it("una sesión en duda de la semana pasada cuenta igual", () => {
    const lunes = estadoDeLaForma({ hoy: "2026-12-21", tramo: tramo("2026-12-19"), sesiones: [hecha("2026-12-19"), enDuda("2026-12-20"), porHacer("2026-12-22")] });
    expect(lunes).toEqual({ tipo: "callado", ultima: "2026-12-19" });
  });

  it("sin plan, a los tres días enteros: no se sabe si descansó", () => {
    expect(hasta("2026-12-22")).toBe("2026-12-22");
    expect(hasta("2026-12-19")).toBe("2026-12-19");
  });

  it("un plan que empieza esta semana no explica las de antes", () => {
    expect(hasta("2026-12-10", [porHacer("2026-12-27")])).toBe("2026-12-10");
  });

  it("lo marcado después de un hueco no lo tapa; lo de antes, sí se sabe", () => {
    expect(hasta("2026-12-20", [enDuda("2026-12-22"), marcada("2026-12-25")])).toBe("2026-12-20");
    expect(hasta("2026-12-20", [marcada("2026-12-21"), enDuda("2026-12-22")])).toBe("2026-12-21");
  });

  it("sin tramo, el último día con carga del PMC", () => {
    const serie = [{ date: "2026-11-02", tss: 60 }, { date: "2026-11-03", tss: 0 }, { date: "2026-12-26", tss: 0 }];
    expect(hasta(null, [], serie)).toBe("2026-11-02");
    expect(hasta(undefined, [], serie)).toBe("2026-11-02");
  });
});
