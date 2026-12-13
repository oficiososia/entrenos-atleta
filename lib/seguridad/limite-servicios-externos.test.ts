/**
 * Auditoría 13-dic-2026: tope por atleta en los proxies a Overpass, BRouter y
 * Open-Meteo. La pura y una acción de punta a punta (sin red).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const red = vi.hoisted(() => ({ puertosCerca: vi.fn(async () => ({ estado: "error" as const, motivo: "sin red en el test" })) }));

vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "atleta-1" })) }));
vi.mock("@/lib/rutas/puertos-queries", () => ({ puertosCerca: red.puertosCerca }));

import {
  __reiniciarLimitesServiciosExternos,
  MOTIVO_TOPE_SERVICIOS_EXTERNOS,
  permitirServicioExterno,
  TOPES_SERVICIOS_EXTERNOS,
} from "@/lib/seguridad/limite-servicios-externos";
import { buscarRutasAPuertosCerca } from "@/app/(app)/donde-entrenar/acciones-puertos";

beforeEach(() => {
  __reiniciarLimitesServiciosExternos();
  red.puertosCerca.mockClear();
});

describe("permitirServicioExterno", () => {
  it("cuenta por atleta y por acción, y la ventana se libera", () => {
    const { maximo, ventanaMs } = TOPES_SERVICIOS_EXTERNOS.rutas;
    for (let i = 0; i < maximo; i++) expect(permitirServicioExterno("rutas", "a", 1_000)).toBe(true);
    expect(permitirServicioExterno("rutas", "a", 1_000)).toBe(false);
    // Otro atleta y otra acción, intactos.
    expect(permitirServicioExterno("rutas", "b", 1_000)).toBe(true);
    expect(permitirServicioExterno("instalaciones", "a", 1_000)).toBe(true);
    // Pasada la ventana, vuelve a dejar.
    expect(permitirServicioExterno("rutas", "a", 1_000 + ventanaMs)).toBe(true);
  });
});

describe("acción: salidas a puertos", () => {
  it("pasado el tope, no llama al servicio y lo dice", async () => {
    const entrada = { lat: 37.4, lon: -6, objetivoM: 60_000, nombre: null, max: 3 };
    for (let i = 0; i < TOPES_SERVICIOS_EXTERNOS.puertos.maximo; i++) await buscarRutasAPuertosCerca(entrada);
    expect(red.puertosCerca).toHaveBeenCalledTimes(TOPES_SERVICIOS_EXTERNOS.puertos.maximo);
    await expect(buscarRutasAPuertosCerca(entrada)).resolves.toEqual({ estado: "error", motivo: MOTIVO_TOPE_SERVICIOS_EXTERNOS });
    expect(red.puertosCerca).toHaveBeenCalledTimes(TOPES_SERVICIOS_EXTERNOS.puertos.maximo);
  });
});
