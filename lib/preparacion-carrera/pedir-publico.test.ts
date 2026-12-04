import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("botid/server", () => ({ checkBotId: vi.fn() }));

import { comprobadorSinProveedor, horaFirmada, type ComprobadorDeBots } from "./anti-bots";
import { descifrarAvisoListo } from "./aviso-listo";
import { VERSION_CASILLA_CONDICIONES_AUTO } from "@/lib/consentimientos/textos";

import { CAMPO_ENTREGA_AUTOMATICA, CAMPO_HOTEL, CAMPO_TIEMPO, HOTEL_EN_EL_FORMULARIO_PUBLICO } from "./formulario";
import { atenderPeticionPublica, enlaceDeLaPeticion, errorDeEnvio, MENSAJE_HOTEL_NO_VALIDO, MENSAJES_DEL_FORMULARIO, RECIEN_PEDIDA_MS, recienPedida, type DependenciasDePedir } from "./pedir-publico";

const SECRETO = "un-secreto-de-mas-de-24-caracteres";
const CLAVE = "maraton-sevilla";
const T0 = 1_800_000_000_000;
const PETICION = "00000000-0000-0000-0000-000000000042";
const FICHA = "d".repeat(64);
const CONTACTO = "contacto@ejemplo.es";
const OK = { resultado: "ok", peticion_id: PETICION, informe_id: "00000000-0000-0000-0000-000000000043", ficha: FICHA };

function formulario(o: Record<string, string> = {}): FormData {
  const f = new FormData();
  const campos: Record<string, string> = {
    clave: CLAVE,
    [CAMPO_TIEMPO]: horaFirmada(SECRETO, CLAVE, T0 - 30_000),
    tramo_edad: "18_o_mas",
    acepta_condiciones: "si",
    objetivo: "terminar",
    ...o,
  };
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

function montar(
  resultadoDeLaBase: Record<string, unknown>,
  opciones: { conCorreo?: boolean; comprobador?: ComprobadorDeBots; cabeceras?: Headers; conHotel?: boolean; entrega?: "no" | "si" | "retraso" } = {},
) {
  const llamadas: Array<[string, Record<string, unknown>]> = [];
  const cliente = {
    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      llamadas.push([fn, args]);
      if (fn === "informe_publico_pedir") return { data: resultadoDeLaBase, error: null };
      return { data: null, error: null };
    },
  };
  const d: DependenciasDePedir = {
    config: { secreto: SECRETO, entrenador: "borja", responsable: "Borja", contacto: CONTACTO, entregaAutomatica: (opciones.entrega ?? "no") !== "no", conRetraso: opciones.entrega === "retraso" },
    cliente,
    cabeceras: opciones.cabeceras ?? new Headers({ "x-vercel-forwarded-for": "203.0.113.7" }),
    ahoraMs: T0,
    conCorreo: opciones.conCorreo ?? false,
    comprobador: opciones.comprobador ?? comprobadorSinProveedor,
    leerCarrera: async (clave) =>
      clave === CLAVE ? { id: "00000000-0000-0000-0000-000000000031", nombre: "Maratón de Sevilla", clave, lat: 37.384, lon: -5.97, logistica: null } : null,
    conHotel: opciones.conHotel ?? false,
    base: "https://nexo.example",
  };
  const rpcs = () => llamadas.map(([fn]) => fn);
  const args = () => llamadas[0]?.[1] ?? {};
  return { d, llamadas, rpcs, args };
}

describe("pedir el plan desde la página pública, sin correo", () => {
  it("ok: queda pedida y va a SU ENLACE PERSONAL (la pantalla de «Pedido»), sin mandar nada", async () => {
    const m = montar(OK);
    expect(await atenderPeticionPublica(m.d, formulario())).toEqual({ ir: `/preparar/mis-datos/${FICHA}` });
    expect(enlaceDeLaPeticion(FICHA)).toBe(`/preparar/mis-datos/${FICHA}`);
    expect(m.rpcs()).toEqual(["informe_publico_pedir"]);
    expect(m.args()).toMatchObject({ p_email: null, p_aviso_por_correo: false });
  });

  it("el correo escrito sin casilla que lo pida no viaja; con «Avisos de Nexo», sí", async () => {
    const sin = montar(OK);
    await atenderPeticionPublica(sin.d, formulario({ email: "Eva@Ejemplo.es" }));
    expect(sin.args()).toMatchObject({ p_email: null });
    const con = montar(OK);
    await atenderPeticionPublica(con.d, formulario({ email: "Eva@Ejemplo.es", acepta_comerciales: "si" }));
    expect(con.args()).toMatchObject({ p_email: "eva@ejemplo.es", p_aviso_por_correo: false });
  });

  it("VALIDACION-DATOS §12.2 y §16: sin proveedor de correo, «avísame por correo» se ignora; con él, va CIFRADO y aparte (nunca a la petición)", async () => {
    const hoy = montar(OK);
    await atenderPeticionPublica(hoy.d, formulario({ email: "eva@ejemplo.es", aviso_correo: "si" }));
    expect(hoy.args()).toMatchObject({ p_email: null, p_aviso_por_correo: false });
    expect(hoy.rpcs()).toEqual(["informe_publico_pedir"]);
    const manana = montar(OK, { conCorreo: true });
    await atenderPeticionPublica(manana.d, formulario({ email: "Eva@Ejemplo.es", aviso_correo: "si" }));
    expect(manana.args()).toMatchObject({ p_email: null, p_aviso_por_correo: false });
    expect(manana.rpcs()).toEqual(["informe_publico_pedir", "informe_aviso_listo_guardar"]);
    const aviso = manana.llamadas[1]![1];
    expect(aviso).toMatchObject({ p_secreto: SECRETO, p_ficha: FICHA, p_email: "eva@ejemplo.es" });
    expect(String(aviso.p_cifrado)).not.toContain("eva");
    expect(descifrarAvisoListo(SECRETO, String(aviso.p_cifrado))).toEqual({ email: "eva@ejemplo.es", enlace: `https://nexo.example/preparar/mis-datos/${FICHA}` });
    // La casilla lo dice: la capa que nombra el correo (versión con `-c`).
    expect((manana.args().p_consentimientos as Array<{ version: string }>)[0]!.version).toMatch(/-c$/);
  });

  it("NX-10 · sin la dirección configurada (`base`), el aviso NO se guarda: nunca se arma con la de la petición", async () => {
    const m = montar(OK, { conCorreo: true });
    m.d.base = undefined;
    expect(await atenderPeticionPublica(m.d, formulario({ email: "eva@ejemplo.es", aviso_correo: "si" }))).toEqual({ ir: `/preparar/mis-datos/${FICHA}` });
    expect(m.rpcs()).toEqual(["informe_publico_pedir"]);
  });

  it("(55) el aviso por correo, solo con 18 o más: con 14-17 ni se pide ni se guarda", async () => {
    const m = montar(OK, { conCorreo: true });
    await atenderPeticionPublica(m.d, formulario({ tramo_edad: "14_a_17", email: "eva@ejemplo.es", aviso_correo: "si" }));
    expect(m.rpcs()).toEqual(["informe_publico_pedir"]);
    expect(m.args()).toMatchObject({ p_email: null });
  });

  it("(55) la capa que se le enseñó con retraso: la versión .2 de la entrega automática, y avisa al entrenador", async () => {
    const m = montar(OK, { entrega: "retraso" });
    const r = await atenderPeticionPublica(m.d, formulario({ [CAMPO_ENTREGA_AUTOMATICA]: "retraso" }));
    expect(r).toMatchObject({ alRecibir: OK.informe_id });
    expect((m.args().p_consentimientos as Array<{ version: string }>)[0]!.version).toBe("pc-cond-auto-borrador-2026-12-03.2");
  });

  it("con 14-17 «Avisos de Nexo» no existe aunque llegue marcada", async () => {
    const m = montar(OK);
    await atenderPeticionPublica(m.d, formulario({ tramo_edad: "14_a_17", email: "eva@ejemplo.es", acepta_comerciales: "si" }));
    expect(m.args()).toMatchObject({ p_email: null, p_tramo_edad: "14_a_17" });
    expect((m.args().p_consentimientos as Array<{ tipo: string }>).map((c) => c.tipo)).toEqual(["informe_carrera"]);
  });

  it("S-02: una hora falsificada es un bot: error genérico con el contacto, sin tocar la base", async () => {
    const m = montar(OK);
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_TIEMPO]: String(T0 - 30_000) }))).toEqual({ error: errorDeEnvio(CONTACTO) });
    expect(errorDeEnvio(CONTACTO)).toContain(CONTACTO);
    expect(m.llamadas).toEqual([]);
  });

  it("S-02: la página abierta más de 2 h pide recargar", async () => {
    const m = montar(OK);
    const r = await atenderPeticionPublica(m.d, formulario({ [CAMPO_TIEMPO]: horaFirmada(SECRETO, CLAVE, T0 - 3 * 3600_000) }));
    expect(r).toEqual({ error: expect.stringMatching(/recárgala/i) });
    expect(m.llamadas).toEqual([]);
  });

  it("D1: si BotID dice bot o falla, el mismo error genérico y sin tocar nada", async () => {
    const bot = montar(OK, { comprobador: { nombre: "botid", comprobar: async () => ({ ok: false }) } });
    expect(await atenderPeticionPublica(bot.d, formulario())).toEqual({ error: errorDeEnvio(CONTACTO) });
    expect(bot.llamadas).toEqual([]);
    const roto = montar(OK, { comprobador: { nombre: "botid", comprobar: async () => ({ ok: false, fallo: true }) } });
    expect(await atenderPeticionPublica(roto.d, formulario())).toEqual({ error: errorDeEnvio(CONTACTO) });
    expect(roto.llamadas).toEqual([]);
  });

  it("S-04: sin IP no se pide nada", async () => {
    const m = montar(OK, { cabeceras: new Headers() });
    expect(await atenderPeticionPublica(m.d, formulario())).toEqual({ error: expect.any(String) });
    expect(m.llamadas).toEqual([]);
  });

  it("S-13: con «Avisos de Nexo», un correo con < > \" ; , o espacios no llega ni a la base", async () => {
    for (const email of ["a<b@c.es", 'a"b@c.es', "a,b@c.es", "a b@c.es", ""]) {
      const m = montar(OK);
      expect(await atenderPeticionPublica(m.d, formulario({ email, acepta_comerciales: "si" }))).toEqual({ error: "Escribe un correo válido para los avisos de Nexo." });
      expect(m.llamadas).toEqual([]);
    }
  });

  it("las negativas de la base se dicen en pantalla", async () => {
    const m = montar({ resultado: "demasiadas" });
    expect(await atenderPeticionPublica(m.d, formulario())).toEqual({ error: "Demasiadas peticiones. Vuelve a intentarlo más tarde." });
  });
});

describe("«mi hotel» desde la página pública (al pedir, SOLO el punto; la búsqueda fue antes)", () => {
  it("ENCENDIDO el 1-dic (lo legal en VALIDACION-DATOS §13)", () => {
    expect(HOTEL_EN_EL_FORMULARIO_PUBLICO).toBe(true);
  });

  it("encendido: a la base va el punto del campo oculto, tal cual", async () => {
    const m = montar(OK, { conHotel: true });
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_HOTEL]: "37.389,-5.984" }))).toEqual({ ir: `/preparar/mis-datos/${FICHA}` });
    expect(m.args().p_respuestas).toMatchObject({ objetivo: "terminar", hotel: { lat: 37.389, lon: -5.984 } });
  });

  it("un TEXTO en el campo (un cliente viejo, un bot) no se busca ni llega a la base: se pide otra vez", async () => {
    const m = montar(OK, { conHotel: true });
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_HOTEL]: "Hotel Alfonso XIII" }))).toEqual({ error: MENSAJE_HOTEL_NO_VALIDO });
    expect(m.llamadas).toEqual([]);
  });

  it("más decimales de los que se guardan (~110 m) tampoco: no se redondea a escondidas", async () => {
    const m = montar(OK, { conHotel: true });
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_HOTEL]: "37.3891,-5.984" }))).toEqual({ error: MENSAJE_HOTEL_NO_VALIDO });
    expect(m.llamadas).toEqual([]);
  });

  it("en blanco, sin hotel", async () => {
    const m = montar(OK, { conHotel: true });
    await atenderPeticionPublica(m.d, formulario({ [CAMPO_HOTEL]: "  " }));
    expect(m.args().p_respuestas).not.toHaveProperty("hotel");
  });

  it("apagado, el campo se ignora", async () => {
    const m = montar(OK);
    await atenderPeticionPublica(m.d, formulario({ [CAMPO_HOTEL]: "37.389,-5.984" }));
    expect(m.args().p_respuestas).not.toHaveProperty("hotel");
  });

  it("al pedir NO se llama a nadie de fuera (ni aunque falte la casilla: la base lo rechaza como siempre)", async () => {
    const pedir = vi.spyOn(globalThis, "fetch");
    const m = montar(OK, { conHotel: true });
    await atenderPeticionPublica(m.d, formulario({ [CAMPO_HOTEL]: "37.389,-5.984" }));
    expect(pedir).not.toHaveBeenCalled();
    pedir.mockRestore();
  });
});

describe("(52) «Generar y entregar al recibir»: la primera capa que se le enseñó", () => {
  const conCasilla = (m: ReturnType<typeof montar>) => (m.args().p_consentimientos as Array<{ tipo: string; version: string }>).find((c) => c.tipo === "informe_carrera")!.version;

  it("enseñada (campo oculto «si») y adulto: la casilla con su versión propia y el expediente que hay que avisar", async () => {
    const m = montar(OK, { entrega: "si" });
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_ENTREGA_AUTOMATICA]: "si", acepta_comerciales: "no" }))).toEqual({ ir: `/preparar/mis-datos/${FICHA}`, alRecibir: OK.informe_id });
    expect(conCasilla(m)).toBe(VERSION_CASILLA_CONDICIONES_AUTO);
  });

  it("con 14-17 se apunta lo que vio, pero no se avisa a nadie (espera al entrenador)", async () => {
    const m = montar(OK, { entrega: "si" });
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_ENTREGA_AUTOMATICA]: "si", tramo_edad: "14_a_17" }))).toEqual({ ir: `/preparar/mis-datos/${FICHA}` });
    expect(conCasilla(m)).toBe(VERSION_CASILLA_CONDICIONES_AUTO);
  });

  it("sin enseñarla: la casilla de siempre y nada que avisar", async () => {
    const m = montar(OK);
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_ENTREGA_AUTOMATICA]: "no" }))).toEqual({ ir: `/preparar/mis-datos/${FICHA}` });
    expect(conCasilla(m)).not.toBe(VERSION_CASILLA_CONDICIONES_AUTO);
  });
});

// Batería de seguridad del 3-dic (entrenos-online/docs/qa/BATERIA-SEGURIDAD-2026-12.md, NX-04).
describe("NX-04 · la versión de la casilla la decide el SERVIDOR, no el campo oculto", () => {
  it("el campo dice «si» pero su interruptor (releído al pedir) está apagado: recargar, sin tocar la base ni avisar a nadie", async () => {
    const m = montar(OK);
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_ENTREGA_AUTOMATICA]: "si" }))).toEqual({ error: MENSAJES_DEL_FORMULARIO.cambiado });
    expect(m.rpcs()).toEqual([]);
  });

  it("al revés (el campo dice «no» y está encendido), sin campo o con otra variante, tampoco: no hay prueba de una capa que no se enseñó", async () => {
    for (const f of [formulario({ [CAMPO_ENTREGA_AUTOMATICA]: "no" }), formulario(), formulario({ [CAMPO_ENTREGA_AUTOMATICA]: "retraso" })]) {
      const m = montar(OK, { entrega: "si" });
      expect(await atenderPeticionPublica(m.d, f)).toEqual({ error: MENSAJES_DEL_FORMULARIO.cambiado });
      expect(m.rpcs()).toEqual([]);
    }
  });

  it("si coincide, la versión sale del servidor", async () => {
    const m = montar(OK, { entrega: "retraso" });
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_ENTREGA_AUTOMATICA]: "retraso" }))).toMatchObject({ alRecibir: OK.informe_id });
    expect((m.args().p_consentimientos as Array<{ version: string }>)[0]!.version).toBe("pc-cond-auto-borrador-2026-12-03.2");
  });
});

describe("el enlace personal tras pedir: la dirección limpia y «Pedido.» por la hora", () => {
  it("se va a la dirección que se guarda, sin parámetros", () => {
    expect(enlaceDeLaPeticion("abc")).toBe("/preparar/mis-datos/abc");
  });

  it("«Pedido.» solo mientras es reciente (y nunca sin hora o con una del futuro)", () => {
    const pedida = "2026-12-03T10:00:00Z";
    const t = Date.parse(pedida);
    expect(recienPedida(pedida, t + 60_000)).toBe(true);
    expect(recienPedida(pedida, t + RECIEN_PEDIDA_MS - 1)).toBe(true);
    expect(recienPedida(pedida, t + RECIEN_PEDIDA_MS)).toBe(false);
    expect(recienPedida(pedida, t - 1)).toBe(false);
    expect(recienPedida(null, t)).toBe(false);
    expect(recienPedida("no es una fecha", t)).toBe(false);
  });
});
