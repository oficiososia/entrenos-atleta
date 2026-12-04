import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { conUnaPorSegundo, ESPERA_ENTRE_BUSQUEDAS_MS, ESPERA_MAXIMA_EN_LA_FILA_MS, filaLlena, MENSAJE_DE_FILA_LLENA } from "./hotel/geocodificar";
import { BUSQUEDAS_POR_IP, buscarCandidatosDelFormulario, limiteDeBusquedasPorIp, VENTANA_DE_BUSQUEDAS_MS } from "./hotel-del-formulario";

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

describe("NX-06 · la fila de Nominatim tiene tope: nadie espera más de 10 s colgado", () => {
  it("con la fila por encima del tope, «llena»; al vaciarse, otra vez entra", async () => {
    const t = 50_000;
    const estado = { siguiente: 0 };
    const dormir = async () => {};
    const enFila = Math.floor(ESPERA_MAXIMA_EN_LA_FILA_MS / ESPERA_ENTRE_BUSQUEDAS_MS) + 1;
    for (let i = 0; i < enFila; i++) {
      expect(filaLlena(estado, () => t), `búsqueda ${i + 1}`).toBe(false);
      await conUnaPorSegundo(async () => "ok", estado, () => t, dormir);
    }
    expect(filaLlena(estado, () => t)).toBe(true);
    expect(filaLlena(estado, () => t + ESPERA_ENTRE_BUSQUEDAS_MS * 2)).toBe(false);
  });

  it("el formulario público con la fila llena contesta ya, sin preguntar a Nominatim; un punto pegado no hace fila", async () => {
    const pedir = vi.fn(async () => new Response("[]", { status: 200 }));
    const carrera = { id: "c", nombre: "Maratón", clave: "maraton", lat: 39.47, lon: -0.37, logistica: null } as unknown as Parameters<typeof buscarCandidatosDelFormulario>[1];
    const llena = { siguiente: Date.now() + 60_000 };
    expect(await buscarCandidatosDelFormulario("Hotel Primus", carrera, llena, pedir as unknown as typeof fetch)).toEqual({ ok: false, error: MENSAJE_DE_FILA_LLENA });
    expect(pedir).not.toHaveBeenCalled();
    expect(llena.siguiente).toBeLessThanOrEqual(Date.now() + 60_000);
    const punto = await buscarCandidatosDelFormulario("39.47, -0.37", carrera, llena, pedir as unknown as typeof fetch);
    expect(punto.ok).toBe(true);
    expect(pedir).not.toHaveBeenCalled();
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
