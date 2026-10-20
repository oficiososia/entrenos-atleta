import { beforeEach, describe, expect, it, vi } from "vitest";

import { CONSENTIMIENTO_VERSION, cuestionarioVacio } from "./cuestionario";
import { enviarAlta, estadoDelCodigo, type ClienteRpc } from "./enviar";

// Hoy el responsable de los datos está vacío y `altaDisponible()` da false: aquí se fuerza.
const disponible = vi.hoisted(() => ({ valor: true }));
vi.mock("./cuestionario", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./cuestionario")>()),
  altaDisponible: () => disponible.valor,
}));

beforeEach(() => {
  disponible.valor = true;
});

function cliente(respuesta: { data: unknown; error: { message?: string } | null }) {
  const rpc = vi.fn(async () => respuesta);
  return { rpc, c: { rpc } as unknown as ClienteRpc };
}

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

const ENVIO = { codigo: "a1b2c3d4e5f6", datos: DATOS, consentimiento: true, version_consentimiento: CONSENTIMIENTO_VERSION };

describe("el envío del alta", () => {
  it("valida antes de llamar a la base y no la llama si falla", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    const r = await enviarAlta(c, { ...ENVIO, datos: { ...DATOS, email: "x" } });
    expect(r).toEqual({ ok: false, error: "Correo no válido", campo: "email" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("llama a enviar_alta con el código normalizado, lo validado y la versión del consentimiento", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    expect(await enviarAlta(c, { ...ENVIO, codigo: " A1B2C3D4E5F6" })).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("enviar_alta", {
      p_codigo: "a1b2c3d4e5f6",
      p_datos: DATOS,
      p_consentimiento: true,
      p_version: CONSENTIMIENTO_VERSION,
    });
  });

  it("sin la versión del consentimiento o con otra no llama a la base", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    const sin = { codigo: ENVIO.codigo, datos: DATOS, consentimiento: true };
    expect((await enviarAlta(c, sin)).ok).toBe(false);
    expect((await enviarAlta(c, { ...ENVIO, version_consentimiento: "vieja" })).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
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
