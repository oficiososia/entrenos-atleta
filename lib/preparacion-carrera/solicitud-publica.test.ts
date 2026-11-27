import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  casillasDelFormulario,
  confirmarInformePublico,
  formularioPublicoEncendido,
  huellaDeIp,
  ipDeLaPeticion,
  secretoDePrepararCarrera,
  solicitarInformePublico,
  type DatosDelFormulario,
} from "./solicitud-publica";

const SECRETO = "un-secreto-de-mas-de-24-caracteres";
const ENCENDIDO = { PREPARAR_CARRERA_PUBLICO: "1" };

const DATOS: DatosDelFormulario = {
  entrenador: "00000000-0000-0000-0000-000000000001",
  responsable: "Borja",
  email: "ana@ejemplo.es",
  catalogoId: "00000000-0000-0000-0000-000000000031",
  tramoEdad: "18_o_mas",
  actualizarD7: true,
  respuestas: { objetivo: "terminar", hidratos_entreno_g_h: "30_a_60" },
  aceptaCondiciones: true,
  aceptaComerciales: false,
};

function cliente(r: { data: unknown; error: { message: string; code?: string } | null }) {
  const rpc = vi.fn(async () => r);
  return { rpc, c: { rpc } };
}

describe("los interruptores y la huella", () => {
  it("apagado salvo PREPARAR_CARRERA_PUBLICO=1; sin secreto (o corto), null", () => {
    expect(formularioPublicoEncendido({})).toBe(false);
    expect(formularioPublicoEncendido({ PREPARAR_CARRERA_PUBLICO: "true" })).toBe(false);
    expect(formularioPublicoEncendido(ENCENDIDO)).toBe(true);
    expect(secretoDePrepararCarrera({ PREPARAR_CARRERA_DB_SECRET: "corto" })).toBeNull();
    expect(secretoDePrepararCarrera({ PREPARAR_CARRERA_DB_SECRET: SECRETO })).toBe(SECRETO);
  });

  it("la huella de la IP es estable, de 64 hex, y no contiene la IP", () => {
    const h = huellaDeIp("203.0.113.7", SECRETO);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(huellaDeIp(" 203.0.113.7 ", SECRETO)).toBe(h);
    expect(huellaDeIp("203.0.113.7", `${SECRETO}x`)).not.toBe(h);
    expect(ipDeLaPeticion(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(ipDeLaPeticion(new Headers())).toBeNull();
  });

  it("las casillas: con 18+ siempre las dos (la comercial en «no» si no la marcó); con 14-17 solo la primera", () => {
    const adultas = casillasDelFormulario(DATOS);
    expect(adultas.map((c) => [c.tipo, c.otorgado])).toEqual([["informe_carrera", true], ["comunicaciones_entrenador", false]]);
    expect(adultas[1]!.texto).toContain("Borja");
    expect(adultas.every((c) => /borrador/.test(c.version))).toBe(true);
    expect(casillasDelFormulario({ ...DATOS, tramoEdad: "14_a_17", aceptaComerciales: null }).map((c) => c.tipo)).toEqual(["informe_carrera"]);
  });
});

describe("solicitarInformePublico", () => {
  it("apagado: ni llama a la base", async () => {
    const { c, rpc } = cliente({ data: null, error: null });
    expect(await solicitarInformePublico(c, SECRETO, "1.2.3.4", DATOS, {})).toEqual({ resultado: "apagado" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("menos de 14, respuestas con peso o sin la casilla 1: se para antes de la base", async () => {
    const { c, rpc } = cliente({ data: null, error: null });
    expect(await solicitarInformePublico(c, SECRETO, "1.2.3.4", { ...DATOS, tramoEdad: "menos_de_14" }, ENCENDIDO)).toEqual({ resultado: "menor_de_14" });
    expect(await solicitarInformePublico(c, SECRETO, "1.2.3.4", { ...DATOS, respuestas: { peso_kg: 60 } as never }, ENCENDIDO)).toEqual({ resultado: "datos_no_validos" });
    expect(await solicitarInformePublico(c, SECRETO, "1.2.3.4", { ...DATOS, aceptaCondiciones: false }, ENCENDIDO)).toEqual({ resultado: "sin_consentimiento" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("manda la HUELLA de la IP (nunca la IP) y devuelve la ficha de confirmación", async () => {
    const { c, rpc } = cliente({ data: { resultado: "ok", peticion_id: "p1", ficha_confirmacion: "f".repeat(64), caduca_at: "2027-01-04T10:00:00Z" }, error: null });
    const r = await solicitarInformePublico(c, SECRETO, "203.0.113.7", DATOS, ENCENDIDO);
    expect(r).toEqual({ resultado: "ok", peticionId: "p1", fichaConfirmacion: "f".repeat(64), caducaAt: "2027-01-04T10:00:00Z" });
    const [fn, args] = rpc.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(fn).toBe("informe_publico_solicitar");
    expect(args.p_ip_huella).toBe(huellaDeIp("203.0.113.7", SECRETO));
    expect(JSON.stringify(args)).not.toContain("203.0.113.7");
  });

  it("traduce las negativas de la base y un error a «error»", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await solicitarInformePublico(cliente({ data: { resultado: "demasiadas" }, error: null }).c, SECRETO, "x", DATOS, ENCENDIDO)).toEqual({ resultado: "demasiadas" });
    expect(await solicitarInformePublico(cliente({ data: { resultado: "raro" }, error: null }).c, SECRETO, "x", DATOS, ENCENDIDO)).toEqual({ resultado: "error" });
    expect(await solicitarInformePublico(cliente({ data: null, error: { message: "x", code: "PGRST202" } }).c, SECRETO, "x", DATOS, ENCENDIDO)).toEqual({ resultado: "error" });
  });
});

describe("confirmarInformePublico", () => {
  it("devuelve las fichas del enlace personal y de la baja", async () => {
    const { c } = cliente({ data: { resultado: "ok", peticion_id: "p1", informe_id: "i1", ficha_derechos: "d".repeat(64), ficha_baja: null }, error: null });
    expect(await confirmarInformePublico(c, SECRETO, "f".repeat(64), "Confirmar solo el informe")).toEqual({
      resultado: "ok",
      peticionId: "p1",
      informeId: "i1",
      fichaDerechos: "d".repeat(64),
      fichaBaja: null,
    });
    expect(await confirmarInformePublico(cliente({ data: { resultado: "caducada" }, error: null }).c, SECRETO, "x", null)).toEqual({ resultado: "caducada" });
  });
});
