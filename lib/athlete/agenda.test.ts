/**
 * Tests de `agenda.ts`.
 *
 * ## `eventCountdownLabel`
 * Antes vivía duplicado con reglas distintas en dos pantallas del mismo
 * producto: la portada (`GoalCard`) medía siempre en semanas y `/objetivos`
 * cambiaba a meses pasadas las 12 semanas. El mismo evento (ej. una carrera a
 * 44 semanas) leía "en 44 semanas" en una pantalla y "En 10 meses" en la otra.
 * Estos tests fijan la escala ÚNICA resultante para que no vuelva a divergir.
 *
 * ## `todayIso`
 * El servidor va en UTC y la app es de Madrid: con la fecha local del servidor,
 * entre las 00:00 y la 01:00 (las 02:00 en verano) «hoy» era ayer (26-dic-2026).
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { eventCountdownLabel, todayIso } from "./agenda";

describe("todayIso: el día en Madrid, con el servidor en UTC", () => {
  beforeAll(() => {
    vi.stubEnv("TZ", "UTC"); // como en producción
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["00:30 en invierno (23:30 UTC del día anterior)", "2026-12-26T23:30:00Z", "2026-12-27"],
    ["00:30 en verano (22:30 UTC del día anterior)", "2026-07-15T22:30:00Z", "2026-07-16"],
    ["01:30 en verano (23:30 UTC del día anterior)", "2026-07-15T23:30:00Z", "2026-07-16"],
    ["mediodía en invierno", "2026-12-26T11:00:00Z", "2026-12-26"],
    ["mediodía en verano", "2026-07-15T10:00:00Z", "2026-07-15"],
    ["23:30 en verano: todavía el mismo día", "2026-07-15T21:30:00Z", "2026-07-15"],
    ["Nochevieja a las 00:30: ya es el año nuevo", "2026-12-31T23:30:00Z", "2027-01-01"],
  ])("a las %s", (_hora, instante, dia) => {
    expect(new Date(instante).getTimezoneOffset()).toBe(0); // la zona del proceso es de verdad UTC
    expect(todayIso(new Date(instante))).toBe(dia);
  });
});

const TODAY = "2026-01-01";

/** `TODAY` + n días, en UTC (mismo criterio que `parseIso`/`isoOfUtc`). */
function plusDays(n: number): string {
  const d = new Date(Date.UTC(2026, 0, 1));
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

describe("eventCountdownLabel", () => {
  it("un evento pasado siempre es 'Pasado', sin importar cuánto hace", () => {
    expect(eventCountdownLabel(plusDays(-1), TODAY)).toBe("Pasado");
    expect(eventCountdownLabel(plusDays(-400), TODAY)).toBe("Pasado");
  });

  it("hoy y mañana son casos con nombre propio, no '0 semanas' ni '1 día'", () => {
    expect(eventCountdownLabel(TODAY, TODAY)).toBe("Hoy");
    expect(eventCountdownLabel(plusDays(1), TODAY)).toBe("Mañana");
  });

  it("de 2 a 6 días muestra DÍAS — lo inminente no se redondea a semanas", () => {
    expect(eventCountdownLabel(plusDays(2), TODAY)).toBe("En 2 días");
    expect(eventCountdownLabel(plusDays(6), TODAY)).toBe("En 6 días");
  });

  it("de 1 a 12 semanas muestra SEMANAS — el rango en el que se organiza un plan", () => {
    expect(eventCountdownLabel(plusDays(7), TODAY)).toBe("En 1 semana");
    expect(eventCountdownLabel(plusDays(8), TODAY)).toBe("En 2 semanas"); // redondea hacia arriba
    expect(eventCountdownLabel(plusDays(13), TODAY)).toBe("En 2 semanas");
    expect(eventCountdownLabel(plusDays(14), TODAY)).toBe("En 2 semanas");
    expect(eventCountdownLabel(plusDays(84), TODAY)).toBe("En 12 semanas"); // 12 semanas exactas: aún semanas
  });

  it("pasadas las 12 semanas cambia a MESES — el caso que motivó el bug", () => {
    // Antes: GoalCard seguía diciendo "en 13 semanas"; /objetivos ya decía
    // "En 3 meses". Con el helper único ambas pantallas leen esto.
    expect(eventCountdownLabel(plusDays(85), TODAY)).toBe("En 3 meses");
    expect(eventCountdownLabel(plusDays(200), TODAY)).toBe("En 7 meses");
    expect(eventCountdownLabel(plusDays(300), TODAY)).toBe("En 10 meses");
  });

  it("el mínimo de meses alcanzable es 3 — nunca hay singular 'En 1 mes'", () => {
    // weeks<=12 se queda con TODO lo <=12 semanas; en cuanto se pasa a meses
    // weeks ya es >=13, y round(13/4.345)=3. "En 1/2 mes(es)" es inalcanzable
    // por construcción — ver comentario en la implementación.
    expect(eventCountdownLabel(plusDays(85), TODAY)).not.toMatch(/1 mes\b/);
    expect(eventCountdownLabel(plusDays(85), TODAY)).not.toMatch(/2 meses/);
  });

  it("el caso real del bug — 44 semanas — da la MISMA unidad que antes divergía", () => {
    // 44 semanas ≈ 308 días. Antes: GoalCard "en 44 semanas", /objetivos
    // "En 10 meses". Ahora es un único valor determinista.
    const eventIso = plusDays(44 * 7);
    expect(eventCountdownLabel(eventIso, TODAY)).toBe("En 10 meses");
  });

  it("a un año o más, sin desglosar meses de más", () => {
    expect(eventCountdownLabel(plusDays(364), TODAY)).toBe("En 12 meses");
    expect(eventCountdownLabel(plusDays(400), TODAY)).toBe("Más de un año");
  });
});
