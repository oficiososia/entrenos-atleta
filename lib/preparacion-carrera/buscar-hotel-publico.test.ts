import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("botid/server", () => ({ checkBotId: vi.fn() }));

import { comprobadorSinProveedor, horaFirmada } from "./anti-bots";
import { atenderBusquedaDelHotel, CAMPO_BUSCAR_HOTEL, MENSAJE_DEMASIADAS_BUSQUEDAS, type DependenciasDeBuscarHotel } from "./buscar-hotel-publico";
import { CAMPO_HOTEL, CAMPO_TIEMPO, CAMPO_TRAMPA, hotelDelCampo, MENSAJE_BUSQUEDA_FALLIDA, valorDelCampoDelHotel } from "./formulario";
import { loQueEnviariaLaMuestra } from "./formulario-de-muestra";
import { limiteDeBusquedasPorIp } from "./hotel-del-formulario";

const SECRETO = "un-secreto-de-mas-de-24-caracteres";
const CLAVE = "maraton-valencia";
const T0 = 1_800_000_000_000;
const CONTACTO = "contacto@ejemplo.es";
const CANDIDATOS = { ok: true as const, candidatos: [{ nombre: "Hotel Primus · Carrer de Menorca 22 · València", punto: { lat: 39.469, lon: -0.376 }, distancia_m: 4600 }] };

function busqueda(o: Record<string, string> = {}): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries({ clave: CLAVE, [CAMPO_TIEMPO]: horaFirmada(SECRETO, CLAVE, T0 - 30_000), [CAMPO_BUSCAR_HOTEL]: "Hotel Primus", ...o })) f.set(k, v);
  return f;
}

function montar(o: Partial<DependenciasDeBuscarHotel> = {}) {
  const buscar = vi.fn(async () => CANDIDATOS);
  const d: DependenciasDeBuscarHotel = {
    config: { secreto: SECRETO, contacto: CONTACTO },
    cabeceras: new Headers({ "x-vercel-forwarded-for": "203.0.113.7" }),
    ahoraMs: T0,
    comprobador: comprobadorSinProveedor,
    permitir: limiteDeBusquedasPorIp().permitir,
    leerCarrera: async (clave) => (clave === CLAVE ? { id: "c", nombre: "Maratón de Valencia", clave, lat: 39.47, lon: -0.37, logistica: null } : null),
    buscar,
    ...o,
  };
  return { d, buscar };
}

describe("«Buscar» mi hotel desde la página pública", () => {
  it("con la barrera pasada: los candidatos, y a buscar va SOLO lo escrito y la carrera", async () => {
    const m = montar();
    expect(await atenderBusquedaDelHotel(m.d, busqueda())).toEqual(CANDIDATOS);
    expect(m.buscar).toHaveBeenCalledWith("Hotel Primus", expect.objectContaining({ clave: CLAVE }));
  });

  it("el campo trampa o una hora falsa: el error de BUSCAR (no el de enviar la petición), y no se busca", async () => {
    expect(MENSAJE_BUSQUEDA_FALLIDA).toBe("No he podido buscar ahora. Prueba otra vez en un momento o pega un enlace del mapa.");
    for (const f of [busqueda({ [CAMPO_TRAMPA]: "http://spam" }), busqueda({ [CAMPO_TIEMPO]: "123.abc" })]) {
      const m = montar();
      const r = await atenderBusquedaDelHotel(m.d, f);
      expect(r).toEqual({ ok: false, error: MENSAJE_BUSQUEDA_FALLIDA });
      expect(JSON.stringify(r)).not.toMatch(/enviar tu petición|No se ha podido enviar/);
      expect(m.buscar).not.toHaveBeenCalled();
    }
  });

  it("BotID dice bot (o falla): el error de buscar, y no se busca", async () => {
    const m = montar({ comprobador: { nombre: "botid", comprobar: async () => ({ ok: false }) } });
    expect(await atenderBusquedaDelHotel(m.d, busqueda())).toEqual({ ok: false, error: MENSAJE_BUSQUEDA_FALLIDA });
    expect(m.buscar).not.toHaveBeenCalled();
  });

  it("sin IP no se busca; y el tope por huella de IP corta", async () => {
    const sinIp = montar({ cabeceras: new Headers() });
    expect(await atenderBusquedaDelHotel(sinIp.d, busqueda())).toEqual({ ok: false, error: MENSAJE_BUSQUEDA_FALLIDA });
    expect(sinIp.buscar).not.toHaveBeenCalled();
    const huellas: string[] = [];
    const tope = montar({ permitir: (h) => (huellas.push(h), false) });
    expect(await atenderBusquedaDelHotel(tope.d, busqueda())).toEqual({ ok: false, error: MENSAJE_DEMASIADAS_BUSQUEDAS });
    // La huella, nunca la IP en claro.
    expect(huellas[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(tope.buscar).not.toHaveBeenCalled();
  });

  it("una carrera que no está: no se busca", async () => {
    const m = montar();
    expect(await atenderBusquedaDelHotel(m.d, busqueda({ clave: "otra-carrera", [CAMPO_TIEMPO]: horaFirmada(SECRETO, "otra-carrera", T0 - 30_000) }))).toMatchObject({ ok: false });
    expect(m.buscar).not.toHaveBeenCalled();
  });
});

describe("el campo oculto de «mi hotel»: solo un punto redondeado", () => {
  it("ida y vuelta; un texto o más decimales no valen", () => {
    expect(valorDelCampoDelHotel({ lat: 39.469, lon: -0.376 })).toBe("39.469,-0.376");
    expect(hotelDelCampo("39.469,-0.376")).toEqual({ lat: 39.469, lon: -0.376 });
    expect(hotelDelCampo("")).toBeNull();
    expect(hotelDelCampo(null)).toBeNull();
    expect(hotelDelCampo("Hotel Primus")).toBe("no_vale");
    expect(hotelDelCampo("39.4693,-0.376")).toBe("no_vale");
    expect(hotelDelCampo("99.1,0")).toBe("no_vale");
  });

  it("la muestra dice lo que iría: solo el punto", () => {
    const f = new FormData();
    f.set(CAMPO_HOTEL, "39.469,-0.376");
    expect(loQueEnviariaLaMuestra(f)).toContain("solo el punto 39.469, -0.376");
    expect(loQueEnviariaLaMuestra(new FormData())).toContain("Sin alojamiento");
  });
});
