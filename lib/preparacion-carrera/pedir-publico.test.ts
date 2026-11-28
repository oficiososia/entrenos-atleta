import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("botid/server", () => ({ checkBotId: vi.fn() }));

import { comprobadorSinProveedor, horaFirmada, type ComprobadorDeBots } from "./anti-bots";
import type { Correo, EnviadorDeCorreo } from "./correo";
import { CAMPO_TIEMPO } from "./formulario";
import { atenderPeticionPublica, ENVIADO, type DependenciasDePedir } from "./pedir-publico";

const SECRETO = "un-secreto-de-mas-de-24-caracteres";
const CLAVE = "maraton-sevilla";
const T0 = 1_800_000_000_000;
const PETICION = "00000000-0000-0000-0000-000000000042";
const FICHA_CONF = "c".repeat(64);
const FICHA_NUEVA = "e".repeat(64);
const BASE = "https://nexo.ejemplo";

function formulario(o: Record<string, string> = {}): FormData {
  const f = new FormData();
  const campos: Record<string, string> = {
    clave: CLAVE,
    [CAMPO_TIEMPO]: horaFirmada(SECRETO, CLAVE, T0 - 30_000),
    tramo_edad: "18_o_mas",
    email: "Eva@Ejemplo.es",
    acepta_condiciones: "si",
    objetivo: "terminar",
    ...o,
  };
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

function montar(resultadoDeLaBase: Record<string, unknown>, opciones: { real?: boolean; comprobador?: ComprobadorDeBots; cabeceras?: Headers } = {}) {
  const llamadas: Array<[string, Record<string, unknown>]> = [];
  const enviados: Correo[] = [];
  const cliente = {
    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      llamadas.push([fn, args]);
      if (fn === "informe_publico_solicitar") return { data: resultadoDeLaBase, error: null };
      if (fn === "peticion_informe_nueva_ficha") return { data: FICHA_NUEVA, error: null };
      if (fn === "preparar_carrera_registrar_envio") return { data: true, error: null };
      return { data: null, error: null };
    },
  };
  const enviador: EnviadorDeCorreo = {
    nombre: "prueba",
    real: opciones.real ?? true,
    async enviar(c) {
      enviados.push(c);
      return { enviado: opciones.real ?? true };
    },
  };
  const d: DependenciasDePedir = {
    config: { secreto: SECRETO, entrenador: "00000000-0000-0000-0000-000000000001", responsable: "Borja", contacto: "contacto@ejemplo.es" },
    cliente,
    cabeceras: opciones.cabeceras ?? new Headers({ "x-vercel-forwarded-for": "203.0.113.7" }),
    base: BASE,
    ahoraMs: T0,
    enviador,
    comprobador: opciones.comprobador ?? comprobadorSinProveedor,
    leerCarrera: async (clave) => (clave === CLAVE ? { id: "00000000-0000-0000-0000-000000000031", nombre: "Maratón de Sevilla", clave } : null),
    env: { PREPARAR_CARRERA_PUBLICO: "1" },
  };
  const rpcs = () => llamadas.map(([fn]) => fn);
  return { d, llamadas, enviados, rpcs };
}

describe("pedir el informe desde la página pública", () => {
  it("ok: va a «Mira tu correo» y le manda la confirmación a su correo", async () => {
    const m = montar({ resultado: "ok", peticion_id: PETICION, ficha_confirmacion: FICHA_CONF, caduca_at: "2027-01-04T10:00:00Z" });
    expect(await atenderPeticionPublica(m.d, formulario())).toEqual({ ir: ENVIADO });
    expect(m.enviados.map((c) => [c.tipo, c.para])).toEqual([["confirmacion", "eva@ejemplo.es"]]);
    expect(m.enviados[0]!.texto).toContain(`${BASE}/preparar/confirmar/${FICHA_CONF}`);
    expect(m.rpcs()).toEqual(["informe_publico_solicitar", "preparar_carrera_registrar_envio"]);
  });

  it("S-03: «ya_pedida» da la MISMA salida que ok, y el enlace personal le llega a SU correo, no a la pantalla", async () => {
    const ok = montar({ resultado: "ok", peticion_id: PETICION, ficha_confirmacion: FICHA_CONF, caduca_at: "x" });
    const ya = montar({ resultado: "ya_pedida", peticion_id: PETICION });
    const salidaOk = await atenderPeticionPublica(ok.d, formulario());
    const salidaYa = await atenderPeticionPublica(ya.d, formulario());
    expect(salidaYa).toEqual(salidaOk);
    expect(ya.enviados).toHaveLength(1);
    expect(ya.enviados[0]).toMatchObject({ tipo: "entrega", para: "eva@ejemplo.es" });
    expect(ya.enviados[0]!.texto).toContain(`${BASE}/preparar/informe/${FICHA_NUEVA}`);
    expect(ya.enviados[0]!.texto).toContain(`${BASE}/preparar/mis-datos/${FICHA_NUEVA}`);
    expect(ya.rpcs()).toEqual(["informe_publico_solicitar", "peticion_informe_nueva_ficha", "preparar_carrera_registrar_envio"]);
  });

  it("S-03: sin correo de verdad, «ya_pedida» no cambia su enlace (se quedaría sin él) y la salida sigue igual", async () => {
    const m = montar({ resultado: "ya_pedida", peticion_id: PETICION }, { real: false });
    expect(await atenderPeticionPublica(m.d, formulario())).toEqual({ ir: ENVIADO });
    expect(m.rpcs()).toEqual(["informe_publico_solicitar"]);
  });

  it("S-02: una hora falsificada es un bot: como si hubiera ido bien, sin tocar la base ni mandar nada", async () => {
    const m = montar({ resultado: "ok" });
    expect(await atenderPeticionPublica(m.d, formulario({ [CAMPO_TIEMPO]: String(T0 - 30_000) }))).toEqual({ ir: ENVIADO });
    expect(m.llamadas).toEqual([]);
    expect(m.enviados).toEqual([]);
  });

  it("S-02: la página abierta más de 2 h pide recargar (una persona no se queda sin informe a escondidas)", async () => {
    const m = montar({ resultado: "ok" });
    const r = await atenderPeticionPublica(m.d, formulario({ [CAMPO_TIEMPO]: horaFirmada(SECRETO, CLAVE, T0 - 3 * 3600_000) }));
    expect(r).toEqual({ error: expect.stringMatching(/recárgala/i) });
    expect(m.llamadas).toEqual([]);
  });

  it("D1: si BotID dice bot, como si hubiera ido bien y sin tocar nada; si BotID falla, un error y tampoco", async () => {
    const bot = montar({ resultado: "ok" }, { comprobador: { nombre: "botid", comprobar: async () => ({ ok: false }) } });
    expect(await atenderPeticionPublica(bot.d, formulario())).toEqual({ ir: ENVIADO });
    expect(bot.llamadas).toEqual([]);
    const roto = montar({ resultado: "ok" }, { comprobador: { nombre: "botid", comprobar: async () => ({ ok: false, fallo: true }) } });
    expect(await atenderPeticionPublica(roto.d, formulario())).toEqual({ error: expect.any(String) });
    expect(roto.llamadas).toEqual([]);
  });

  it("S-04: sin IP no se pide nada (antes iba todo a una huella común «0.0.0.0»)", async () => {
    const m = montar({ resultado: "ok" }, { cabeceras: new Headers() });
    expect(await atenderPeticionPublica(m.d, formulario())).toEqual({ error: expect.any(String) });
    expect(m.llamadas).toEqual([]);
  });

  it("S-13: un correo con < > \" ; , o espacios no llega ni a la base", async () => {
    for (const email of ["a<b@c.es", 'a"b@c.es', "a,b@c.es", "a b@c.es"]) {
      const m = montar({ resultado: "ok" });
      expect(await atenderPeticionPublica(m.d, formulario({ email }))).toEqual({ error: "Escribe un correo válido." });
      expect(m.llamadas).toEqual([]);
    }
  });

  it("las negativas de la base se dicen en pantalla (las que no dicen nada de otra persona)", async () => {
    const m = montar({ resultado: "demasiadas" });
    expect(await atenderPeticionPublica(m.d, formulario())).toEqual({ error: "Demasiadas peticiones. Vuelve a intentarlo más tarde." });
  });
});
