import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  agruparIp,
  casillasDelFormulario,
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
  avisoPorCorreo: false,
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

  it("manda la HUELLA de la IP (nunca la IP) y devuelve la ficha del ENLACE PERSONAL", async () => {
    const { c, rpc } = cliente({ data: { resultado: "ok", peticion_id: "p1", informe_id: "i1", ficha: "f".repeat(64) }, error: null });
    const r = await solicitarInformePublico(c, SECRETO, "203.0.113.7", DATOS, ENCENDIDO);
    expect(r).toEqual({ resultado: "ok", peticionId: "p1", informeId: "i1", ficha: "f".repeat(64) });
    const [fn, args] = rpc.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(fn).toBe("informe_publico_pedir");
    expect(args.p_ip_huella).toBe(huellaDeIp("203.0.113.7", SECRETO));
    expect(JSON.stringify(args)).not.toContain("203.0.113.7");
  });

  it("el correo solo viaja si algo lo pide: escrito sin casilla, no sale; con «Avisos de Nexo» sin correo, se para", async () => {
    const { c, rpc } = cliente({ data: { resultado: "ok", peticion_id: "p1", informe_id: "i1", ficha: "f".repeat(64) }, error: null });
    await solicitarInformePublico(c, SECRETO, "1.2.3.4", DATOS, ENCENDIDO);
    expect((rpc.mock.calls[0] as unknown as [string, Record<string, unknown>])[1]).toMatchObject({ p_email: null, p_aviso_por_correo: false });
    await solicitarInformePublico(c, SECRETO, "1.2.3.4", { ...DATOS, aceptaComerciales: true }, ENCENDIDO);
    expect((rpc.mock.calls[1] as unknown as [string, Record<string, unknown>])[1]).toMatchObject({ p_email: "ana@ejemplo.es" });
    expect(await solicitarInformePublico(c, SECRETO, "1.2.3.4", { ...DATOS, email: null, aceptaComerciales: true }, ENCENDIDO)).toEqual({ resultado: "email_no_valido" });
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("una ficha que no es de 64 hex no vale como «ok»", async () => {
    expect(await solicitarInformePublico(cliente({ data: { resultado: "ok", peticion_id: "p1", ficha: "corta" }, error: null }).c, SECRETO, "x", DATOS, ENCENDIDO)).toEqual({ resultado: "error" });
  });

  it("traduce las negativas de la base y un error a «error»", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await solicitarInformePublico(cliente({ data: { resultado: "demasiadas" }, error: null }).c, SECRETO, "x", DATOS, ENCENDIDO)).toEqual({ resultado: "demasiadas" });
    expect(await solicitarInformePublico(cliente({ data: { resultado: "raro" }, error: null }).c, SECRETO, "x", DATOS, ENCENDIDO)).toEqual({ resultado: "error" });
    expect(await solicitarInformePublico(cliente({ data: null, error: { message: "x", code: "PGRST202" } }).c, SECRETO, "x", DATOS, ENCENDIDO)).toEqual({ resultado: "error" });
  });
});

describe("la IP de los límites (SEGURIDAD-FORMULARIO.md S-04, S-05)", () => {
  it("IPv6: toda una /64 es la MISMA huella (cambiar de dirección dentro de la red no estrena límite)", () => {
    expect(agruparIp("2a01:4f8:1:2::1")).toBe("2a01:4f8:1:2::/64");
    expect(agruparIp("2A01:04F8:0001:0002:ffff:0:0:9")).toBe("2a01:4f8:1:2::/64");
    expect(agruparIp("::1")).toBe("0:0:0:0::/64");
    const misma = ["2a01:4f8:1:2::1", "2a01:4f8:1:2::2", "2a01:4f8:1:2:ffff::9"].map((ip) => huellaDeIp(ip, SECRETO));
    expect(new Set(misma).size).toBe(1);
    expect(huellaDeIp("2a01:4f8:1:3::1", SECRETO)).not.toBe(misma[0]);
  });

  it("IPv4 tal cual, y la IPv4 escrita como IPv6 (::ffff:a.b.c.d) es la misma", () => {
    expect(agruparIp("203.0.113.7")).toBe("203.0.113.7");
    expect(agruparIp("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(huellaDeIp("::ffff:203.0.113.7", SECRETO)).toBe(huellaDeIp("203.0.113.7", SECRETO));
  });

  it("lo que no es una IP no vale", () => {
    expect(agruparIp("")).toBeNull();
    expect(agruparIp("hola")).toBeNull();
    expect(agruparIp("999.1.1.1")).toBeNull();
  });

  it("lee primero la cabecera que pone Vercel y que un proxy no pisa (x-vercel-forwarded-for)", () => {
    expect(ipDeLaPeticion(new Headers({ "x-vercel-forwarded-for": "198.51.100.4", "x-forwarded-for": "10.0.0.1" }))).toBe("198.51.100.4");
    expect(ipDeLaPeticion(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(ipDeLaPeticion(new Headers({ "x-real-ip": "203.0.113.8" }))).toBe("203.0.113.8");
  });
});
