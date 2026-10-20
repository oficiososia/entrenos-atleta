import { describe, expect, it, vi } from "vitest";

import { cuestionarioVacio } from "./cuestionario";
import { enviarAlta, estadoDelCodigo, type ClienteRpc } from "./enviar";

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
  available_days: [2, 4],
};

describe("el envío del alta", () => {
  it("valida antes de llamar a la base y no la llama si falla", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    const r = await enviarAlta(c, { codigo: "a1b2c3d4e5f6", datos: { ...DATOS, email: "x" }, consentimiento: true });
    expect(r).toEqual({ ok: false, error: "Correo no válido", campo: "email" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("llama a enviar_alta con el código normalizado y lo validado", async () => {
    const { rpc, c } = cliente({ data: "enviada", error: null });
    expect(await enviarAlta(c, { codigo: " A1B2C3D4E5F6", datos: DATOS, consentimiento: true })).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("enviar_alta", {
      p_codigo: "a1b2c3d4e5f6",
      p_datos: DATOS,
      p_consentimiento: true,
    });
  });

  it("traduce el rechazo de la base", async () => {
    const { c } = cliente({ data: "caducada", error: null });
    const r = await enviarAlta(c, { codigo: "a1b2c3d4e5f6", datos: DATOS, consentimiento: true });
    expect(r).toEqual({ ok: false, error: "Este enlace ha caducado. Pide otro a tu entrenador." });
  });

  it("el estado del código: lo conocido o null", async () => {
    expect(await estadoDelCodigo(cliente({ data: "usada", error: null }).c, "x")).toBe("usada");
    expect(await estadoDelCodigo(cliente({ data: "raro", error: null }).c, "x")).toBeNull();
    expect(await estadoDelCodigo(cliente({ data: null, error: { message: "no existe" } }).c, "x")).toBeNull();
  });
});
