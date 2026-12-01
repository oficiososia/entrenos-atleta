import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { conUnaPorSegundo, ESPERA_ENTRE_BUSQUEDAS_MS } from "./hotel/geocodificar";
import { BUSQUEDAS_POR_IP, limiteDeBusquedasPorIp, VENTANA_DE_BUSQUEDAS_MS } from "./hotel-del-formulario";

describe("«mi hotel» del formulario: una búsqueda por segundo (política de Nominatim)", () => {
  it("la primera sale ya; las siguientes, separadas por la espera", async () => {
    let t = 10_000;
    const esperas: number[] = [];
    const dormir = async (ms: number) => {
      esperas.push(ms);
    };
    const estado = { siguiente: 0 };
    const hacer = async () => "ok";
    await conUnaPorSegundo(hacer, estado, () => t, dormir);
    await conUnaPorSegundo(hacer, estado, () => t, dormir);
    await conUnaPorSegundo(hacer, estado, () => t, dormir);
    expect(esperas).toEqual([ESPERA_ENTRE_BUSQUEDAS_MS, 2 * ESPERA_ENTRE_BUSQUEDAS_MS]);
    // Pasado el tiempo, no espera.
    t += 10_000;
    esperas.length = 0;
    await conUnaPorSegundo(hacer, estado, () => t, dormir);
    expect(esperas).toEqual([]);
  });
});

describe("«mi hotel» del formulario: el tope de búsquedas por huella de IP", () => {
  it("deja buscar hasta el tope en la ventana; después no, y pasada la ventana otra vez", () => {
    const l = limiteDeBusquedasPorIp();
    const t = 1_000_000;
    for (let i = 0; i < BUSQUEDAS_POR_IP; i++) expect(l.permitir("a", t + i)).toBe(true);
    expect(l.permitir("a", t + 100)).toBe(false);
    // Otra huella, aparte.
    expect(l.permitir("b", t + 100)).toBe(true);
    expect(l.permitir("a", t + VENTANA_DE_BUSQUEDAS_MS + 50)).toBe(true);
  });
});
