import { beforeEach, describe, expect, it, vi } from "vitest";

import { CONSENTIMIENTO_VERSION, cuestionarioVacio } from "./cuestionario";
import { consentimientosDelAlta, enviarAlta, estadoDelCodigo, type ClienteRpc } from "./enviar";
import { VERSIONES, textoDe } from "@/lib/consentimientos/textos";

// Hoy el responsable de los datos está vacío y `altaDisponible()` da false: aquí se fuerza.
const disponible = vi.hoisted(() => ({ valor: true }));
vi.mock("./cuestionario", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./cuestionario")>()),
  altaDisponible: () => disponible.valor,
}));

beforeEach(() => {
  disponible.valor = true;
});

type Respuesta = { data: unknown; error: { message?: string } | null };

/** `alta_es_de_grupo` contesta `grupo` (por defecto, «no»); lo demás, `respuesta`. */
function cliente(respuesta: Respuesta, grupo: Respuesta = { data: false, error: null }) {
  const rpc = vi.fn(async (fn: string) => (fn === "alta_es_de_grupo" ? grupo : respuesta));
  return { rpc, c: { rpc } as unknown as ClienteRpc };
}

const llamoAEnviar = (rpc: ReturnType<typeof cliente>["rpc"]) => rpc.mock.calls.some(([fn]) => fn === "enviar_alta");

const DATOS = {
  ...cuestionarioVacio(),
  first_name: "Ana",
  last_name: "Ruiz",
  email: "ana@example.com",
  birthdate: "1995-06-01",
  gender: "female" as const,
  body_weight_kg: 58,
  modality: "triathlon" as const,
  available_days: [2, 4],
};

const ENVIO = { codigo: "a1b2c3d4e5f6", datos: DATOS, consentimiento: true, version_consentimiento: CONSENTIMIENTO_VERSION, terminos: true, ia_salud: false };

describe("el envío del alta", () => {
  it("valida antes de llamar a la base y no la llama si falla", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    const r = await enviarAlta(c, { ...ENVIO, datos: { ...DATOS, email: "x" } });
    expect(r).toEqual({ ok: false, error: "Correo no válido", campo: "email" });
    expect(llamoAEnviar(rpc)).toBe(false);
  });

  it("llama a enviar_alta con el código normalizado, lo validado y la versión del consentimiento", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    expect(await enviarAlta(c, { ...ENVIO, codigo: " A1B2C3D4E5F6" })).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("enviar_alta", {
      p_codigo: "a1b2c3d4e5f6",
      p_datos: DATOS,
      p_consentimiento: true,
      p_version: CONSENTIMIENTO_VERSION,
      p_consentimientos: consentimientosDelAlta(false, false),
    });
  });

  it("manda las tres casillas con su versión y su texto; la de IA, la que eligió", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    await enviarAlta(c, { ...ENVIO, ia_salud: true });
    const args = (rpc.mock.calls.find(([fn]) => fn === "enviar_alta") as unknown[])[1] as { p_consentimientos: Array<Record<string, unknown>> };
    expect(args.p_consentimientos.map((x) => [x.tipo, x.otorgado])).toEqual([
      ["terminos", true],
      ["salud", true],
      ["ia_salud", true],
    ]);
    for (const x of args.p_consentimientos) {
      expect(x.version).toBe(VERSIONES[x.tipo as keyof typeof VERSIONES]);
      expect(x.texto).toBe(textoDe(x.tipo as "salud", false));
    }
  });

  it("sin términos no llama a la base; sin elegir la IA, tampoco (se elige: no viene marcada)", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    expect((await enviarAlta(c, { ...ENVIO, terminos: false })).ok).toBe(false);
    const { ia_salud: _ia, ...sinIa } = ENVIO;
    void _ia;
    expect((await enviarAlta(c, sinIa)).ok).toBe(false);
    expect(llamoAEnviar(rpc)).toBe(false);
  });

  it("sin la migración nueva (PGRST202) cae a la enviar_alta de 4 argumentos", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: false, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "Could not find the function" } })
      .mockResolvedValueOnce({ data: "enviada", error: null });
    expect(await enviarAlta({ rpc } as unknown as ClienteRpc, ENVIO)).toEqual({ ok: true });
    expect(rpc.mock.calls[2]![1]).not.toHaveProperty("p_consentimientos");
  });

  it("sin la versión del consentimiento o con otra no llama a la base", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    const sin = { codigo: ENVIO.codigo, datos: DATOS, consentimiento: true };
    expect((await enviarAlta(c, sin)).ok).toBe(false);
    expect((await enviarAlta(c, { ...ENVIO, version_consentimiento: "vieja" })).ok).toBe(false);
    expect(llamoAEnviar(rpc)).toBe(false);
  });

  it("si el alta no está disponible no llama a la base", async () => {
    disponible.valor = false;
    const { rpc, c } = cliente({ data: "enviada", error: null });
    expect(await enviarAlta(c, ENVIO)).toEqual({ ok: false, error: "Este enlace aún no está disponible." });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["caducada", "Este enlace ha caducado. Pide otro a tu entrenador."],
    ["usada", "Este enlace ya se ha usado. Pide otro a tu entrenador."],
    ["no_existe", "Este enlace no vale. Pide otro a tu entrenador."],
    ["ya_enviada", "Ya lo has enviado. Si necesitas cambiar algo, díselo a tu entrenador."],
    ["version_no_valida", "Recarga la página e inténtalo de nuevo."],
    ["sin_consentimiento", "Marca la casilla para enviar."],
    ["datos_no_validos", "Revisa los datos."],
    ["demasiado_grande", "Hay demasiado texto. Acorta las notas."],
    ["algo_raro", "No se ha podido enviar. Inténtalo de nuevo."],
  ])("traduce el rechazo «%s» de la base", async (data, error) => {
    const { c } = cliente({ data, error: null });
    expect(await enviarAlta(c, ENVIO)).toEqual({ ok: false, error });
  });

  it("un fallo de la base da el mensaje genérico", async () => {
    const { c } = cliente({ data: null, error: { message: "boom" } });
    expect(await enviarAlta(c, ENVIO)).toEqual({ ok: false, error: "No se ha podido enviar. Inténtalo de nuevo." });
  });

  it("pregunta a la base si es de grupo con el código normalizado", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    await enviarAlta(c, { ...ENVIO, codigo: " A1B2C3D4E5F6" });
    expect(rpc).toHaveBeenCalledWith("alta_es_de_grupo", { p_codigo: "a1b2c3d4e5f6" });
  });

  it("de grupo: días, gimnasio y piscina no se piden y, si llegan, se mandan vacíos", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null }, { data: true, error: null });
    const conTodo = { ...DATOS, available_days: [1, 2], includes_gym: true, material_gym: ["barra" as const], pool_length_m: 50 as const, pool_days: [3] };
    expect(await enviarAlta(c, { ...ENVIO, datos: conTodo })).toEqual({ ok: true });
    expect(await enviarAlta(c, { ...ENVIO, datos: { ...DATOS, available_days: [] } })).toEqual({ ok: true });
    const enviados = rpc.mock.calls.filter(([fn]) => fn === "enviar_alta").map((x) => (x as unknown[])[1] as { p_datos: Record<string, unknown> });
    for (const e of enviados) {
      expect(e.p_datos).toMatchObject({ available_days: [], includes_gym: false, material_gym: [], pool_length_m: null, pool_days: [] });
    }
  });

  it("suelto: sin días no se envía", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    expect(await enviarAlta(c, { ...ENVIO, datos: { ...DATOS, available_days: [] } })).toEqual({
      ok: false,
      error: "Marca al menos un día",
      campo: "available_days",
    });
    expect(llamoAEnviar(rpc)).toBe(false);
  });

  it("si no sabe si es de grupo, no envía", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null }, { data: null, error: { message: "no existe" } });
    expect(await enviarAlta(c, ENVIO)).toEqual({ ok: false, error: "No se ha podido enviar. Inténtalo de nuevo." });
    expect(llamoAEnviar(rpc)).toBe(false);
  });

  it("es de grupo: sí, no, o null si la base no contesta", async () => {
    const { esDeGrupo } = await import("./enviar");
    expect(await esDeGrupo(cliente({ data: null, error: null }, { data: true, error: null }).c, "x")).toBe(true);
    expect(await esDeGrupo(cliente({ data: null, error: null }, { data: false, error: null }).c, "x")).toBe(false);
    expect(await esDeGrupo(cliente({ data: null, error: null }, { data: null, error: { message: "x" } }).c, "x")).toBeNull();
  });

  it("el estado del código: lo conocido o null", async () => {
    expect(await estadoDelCodigo(cliente({ data: "usada", error: null }).c, "x")).toBe("usada");
    expect(await estadoDelCodigo(cliente({ data: "enviada", error: null }).c, "x")).toBe("enviada");
    expect(await estadoDelCodigo(cliente({ data: "raro", error: null }).c, "x")).toBeNull();
    expect(await estadoDelCodigo(cliente({ data: null, error: { message: "no existe" } }).c, "x")).toBeNull();
  });
});

describe("el enlace para completar y el revocado", () => {
  it("la precarga trae nombre, apellidos y email, o null", async () => {
    const { precargaParaCompletar } = await import("./enviar");
    const con = (r: { data: unknown; error: { message?: string } | null }) =>
      ({ rpc: async () => r }) as unknown as import("./enviar").ClienteRpc;
    expect(await precargaParaCompletar(con({ data: { first_name: "Ana", last_name: "Ruiz", email: "a@x.es" }, error: null }), "x")).toEqual({
      first_name: "Ana",
      last_name: "Ruiz",
      email: "a@x.es",
    });
    expect(await precargaParaCompletar(con({ data: null, error: null }), "x")).toBeNull();
    expect(await precargaParaCompletar(con({ data: null, error: { message: "no" } }), "x")).toBeNull();
  });

  it("«revocada» es un estado conocido", async () => {
    const { estadoDelCodigo } = await import("./enviar");
    const c = { rpc: async () => ({ data: "revocada", error: null }) } as unknown as import("./enviar").ClienteRpc;
    expect(await estadoDelCodigo(c, "x")).toBe("revocada");
  });
});
