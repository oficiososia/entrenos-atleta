import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  estadoDelReloj,
  RELOJ_APAGADO,
  relojAutomaticoDisponible,
} from "@/lib/intervals-icu/reloj-automatico";

/**
 * El interruptor del reloj automático: encendido SOLO con alta de OAuth Y el
 * token del atleta. El id en la ficha (el enlace a mano de antes del 20-dic)
 * no cuenta.
 */
describe("relojAutomaticoDisponible", () => {
  it.each([
    [{ oauth: false, hasToken: false }, false],
    [{ oauth: false, hasToken: true }, false],
    [{ oauth: true, hasToken: false }, false],
    [{ oauth: true, hasToken: true }, true],
  ])("%o → %s", (entrada, esperado) => {
    expect(relojAutomaticoDisponible(entrada)).toBe(esperado);
  });
});

describe("estadoDelReloj", () => {
  it("hoy (sin alta de OAuth): todo apagado", () => {
    expect(estadoDelReloj({ oauth: false, hasToken: false })).toEqual(RELOJ_APAGADO);
  });

  it("con alta y sin token: se puede conectar, pero nada llega solo", () => {
    expect(estadoDelReloj({ oauth: true, hasToken: false })).toEqual({ automatico: false, conectable: true });
  });

  it("con alta y token: encendido", () => {
    expect(estadoDelReloj({ oauth: true, hasToken: true })).toEqual({ automatico: true, conectable: true });
  });
});

const status = vi.hoisted(() => ({ getIntervalsIcuStatus: vi.fn() }));
vi.mock("@/lib/intervals-icu/status", () => status);

describe("leerEstadoDelReloj (servidor)", () => {
  const antes = { ...process.env };
  beforeEach(() => {
    status.getIntervalsIcuStatus.mockReset();
  });
  afterEach(() => {
    process.env = { ...antes };
  });

  it("sin alta de OAuth: apagado y sin leer la base", async () => {
    delete process.env.INTERVALS_ICU_CLIENT_ID;
    delete process.env.INTERVALS_ICU_CLIENT_SECRET;
    const { leerEstadoDelReloj } = await import("@/lib/intervals-icu/reloj-automatico-servidor");
    await expect(leerEstadoDelReloj()).resolves.toEqual(RELOJ_APAGADO);
    expect(status.getIntervalsIcuStatus).not.toHaveBeenCalled();
  });

  it("con alta y el token del atleta: encendido", async () => {
    process.env.INTERVALS_ICU_CLIENT_ID = "id";
    process.env.INTERVALS_ICU_CLIENT_SECRET = "secreto";
    status.getIntervalsIcuStatus.mockResolvedValue({ hasToken: true });
    const { leerEstadoDelReloj } = await import("@/lib/intervals-icu/reloj-automatico-servidor");
    await expect(leerEstadoDelReloj()).resolves.toEqual({ automatico: true, conectable: true });
  });

  it("con alta y un enlace a mano sin token: apagado", async () => {
    process.env.INTERVALS_ICU_CLIENT_ID = "id";
    process.env.INTERVALS_ICU_CLIENT_SECRET = "secreto";
    status.getIntervalsIcuStatus.mockResolvedValue({ hasToken: false, configured: true });
    const { leerEstadoDelReloj } = await import("@/lib/intervals-icu/reloj-automatico-servidor");
    await expect(leerEstadoDelReloj()).resolves.toEqual({ automatico: false, conectable: true });
  });

  it("si la lectura falla: apagado (mejor ofrecer la descarga que prometer el reloj)", async () => {
    process.env.INTERVALS_ICU_CLIENT_ID = "id";
    process.env.INTERVALS_ICU_CLIENT_SECRET = "secreto";
    status.getIntervalsIcuStatus.mockRejectedValue(new Error("sin red"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { leerEstadoDelReloj } = await import("@/lib/intervals-icu/reloj-automatico-servidor");
    await expect(leerEstadoDelReloj()).resolves.toEqual({ automatico: false, conectable: true });
  });
});
