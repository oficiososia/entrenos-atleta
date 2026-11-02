import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * El ajuste por calor de «Hoy» saca el sitio del MISMO sitio que el tiempo
 * (`posicionDelTiempo`): la ubicación del dispositivo solo si el atleta activó
 * «Usar mi ubicación», y si no su sitio principal. Lo que se protege aquí:
 *   · sin sitio no hay ajuste, y ni siquiera se pregunta al tiempo;
 *   · con sitio, se pregunta en ESE punto, redondeado a 2 decimales;
 *   · el cliente ya no manda coordenadas: si las manda, no mandan.
 * Que el banner no toque la geolocalización lo dice su fuente (no llama a
 * `navigator.geolocation`); aquí se prueba la mitad del servidor.
 */

const estado = vi.hoisted(() => ({
  posicion: null as { lat: number; lon: number } | null,
}));

vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "ATLETA" })) }));
vi.mock("@/lib/meteo/posicion-del-tiempo", () => ({
  posicionDelTiempo: vi.fn(async () => estado.posicion),
}));
vi.mock("@/lib/meteo/open-meteo", () => ({
  redondearCoordenada: (g: number) => Math.round(g * 100) / 100,
  obtenerCondicionEn: vi.fn(async () => ({ ok: true, condicion: null })),
}));

import { obtenerCondicionEn } from "@/lib/meteo/open-meteo";

import { calcularAjusteCalorHoy } from "./ajuste-calor-actions";

const ENTRADA = { discipline: "carrera", ritmoObjetivoSKm: 300, esContinua: true } as const;

describe("calcularAjusteCalorHoy", () => {
  beforeEach(() => {
    vi.mocked(obtenerCondicionEn).mockClear();
    estado.posicion = null;
  });

  it("sin sitio del tiempo no hay ajuste y no se consulta el tiempo", async () => {
    expect(await calcularAjusteCalorHoy(ENTRADA)).toBeNull();
    expect(obtenerCondicionEn).not.toHaveBeenCalled();
  });

  it("consulta en el sitio del tiempo, a 2 decimales", async () => {
    estado.posicion = { lat: 40.54321, lon: -3.64123 };
    await calcularAjusteCalorHoy(ENTRADA);
    expect(obtenerCondicionEn).toHaveBeenCalledWith(40.54, -3.64, expect.any(String));
  });

  it("las coordenadas que mande el cliente no cuentan", async () => {
    estado.posicion = { lat: 41.65, lon: -0.88 };
    await calcularAjusteCalorHoy({ ...ENTRADA, lat: 10, lon: 10 });
    expect(obtenerCondicionEn).toHaveBeenCalledWith(41.65, -0.88, expect.any(String));
  });
});
