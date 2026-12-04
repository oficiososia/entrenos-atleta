import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("botid/server", () => ({ checkBotId: vi.fn() }));

import { comprobadorSinProveedor, horaFirmada } from "./anti-bots";
import { atenderBusquedaDelHotel, atenderPlanosDelHotel, CAMPO_BUSCAR_HOTEL, MENSAJE_DEMASIADAS_BUSQUEDAS, type DependenciasDeBuscarHotel, type DependenciasDePlanosDelHotel } from "./buscar-hotel-publico";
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

// Batería de seguridad del 3-dic (entrenos-online/docs/qa/BATERIA-SEGURIDAD-2026-12.md, NX-05): el mapita
// costaba 4 consultas a la base por llamada, sin barrera ni tope.
describe("NX-05 · el mapita del hotel, con la MISMA barrera que «Buscar»", () => {
  const PLANOS = [{ id: "p" }] as unknown as Awaited<ReturnType<DependenciasDePlanosDelHotel["leerPlanos"]>>;
  function montarPlanos(o: Partial<DependenciasDePlanosDelHotel> = {}) {
    const leerPlanos = vi.fn(async () => PLANOS);
    const d: DependenciasDePlanosDelHotel = {
      config: { secreto: SECRETO, contacto: CONTACTO },
      cabeceras: new Headers({ "x-vercel-forwarded-for": "203.0.113.7" }),
      ahoraMs: T0,
      comprobador: comprobadorSinProveedor,
      permitir: limiteDeBusquedasPorIp().permitir,
      leerPlanos,
      ...o,
    };
    return { d, leerPlanos };
  }
  const pedirPlanos = (o: Record<string, string> = {}) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ clave: CLAVE, [CAMPO_TIEMPO]: horaFirmada(SECRETO, CLAVE, T0 - 30_000), ...o })) f.set(k, v);
    return f;
  };

  it("con la barrera pasada: los planos de ESA carrera (la de la hora firmada)", async () => {
    const m = montarPlanos();
    expect(await atenderPlanosDelHotel(m.d, pedirPlanos())).toBe(PLANOS);
    expect(m.leerPlanos).toHaveBeenCalledWith(CLAVE);
  });

  it("sin hora firmada, con otra clave, con el campo trampa, BotID en contra, sin IP o pasado el tope por IP: nada y NINGUNA consulta", async () => {
    const casos: Array<[Partial<DependenciasDePlanosDelHotel>, FormData]> = [
      [{}, pedirPlanos({ [CAMPO_TIEMPO]: "" })],
      [{}, pedirPlanos({ clave: "otra-carrera" })],
      [{}, pedirPlanos({ clave: "NO VALE" , [CAMPO_TIEMPO]: horaFirmada(SECRETO, "NO VALE", T0 - 30_000) })],
      [{}, pedirPlanos({ [CAMPO_TRAMPA]: "http://spam" })],
      [{ comprobador: { nombre: "botid", comprobar: async () => ({ ok: false }) } }, pedirPlanos()],
      [{ comprobador: { nombre: "botid", comprobar: async () => ({ ok: false, fallo: true }) } }, pedirPlanos()],
      [{ cabeceras: new Headers() }, pedirPlanos()],
      [{ permitir: () => false }, pedirPlanos()],
    ];
    for (const [o, f] of casos) {
      const m = montarPlanos(o);
      expect(await atenderPlanosDelHotel(m.d, f)).toEqual([]);
      expect(m.leerPlanos).not.toHaveBeenCalled();
    }
  });

  it("30 llamadas seguidas de la misma IP: el tope corta (antes, 30 de 30)", async () => {
    const tope = limiteDeBusquedasPorIp();
    let servidas = 0;
    for (let k = 0; k < 30; k++) {
      const m = montarPlanos({ permitir: tope.permitir });
      if ((await atenderPlanosDelHotel(m.d, pedirPlanos())).length > 0) servidas++;
    }
    expect(servidas).toBe(10);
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
