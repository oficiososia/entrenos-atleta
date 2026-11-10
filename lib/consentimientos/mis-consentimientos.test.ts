import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { CONTACTO_DATOS } from "@/lib/legal/titular";

import { conTutor, hayQuePedirAlEntrar, leerCambio, leerMisConsentimientos, registrarConsentimiento } from "./mis-consentimientos";
import { CONTACTO_CONSENTIMIENTOS, VERSIONES, textoDe } from "./textos";

const ATLETA = "10000000-0000-0000-0000-000000000001";

function cliente(respuesta: { data?: unknown; error: { code?: string; message?: string } | null }) {
  const insert = vi.fn(async () => respuesta);
  const eq = vi.fn(async () => respuesta);
  const from = vi.fn(() => ({ insert, select: () => ({ eq }) }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { c: { from } as any, from, insert };
}

describe("textos de los consentimientos", () => {
  it("el correo es el de la ficha legal", () => {
    expect(CONTACTO_CONSENTIMIENTOS).toBe(CONTACTO_DATOS);
    expect(textoDe("salud")).toContain(CONTACTO_DATOS);
  });

  it("es espejo idéntico del de la app del entrenador (si está al lado)", () => {
    const original = path.resolve(__dirname, "../../../entrenos-online/lib/consentimientos/textos.ts");
    if (!existsSync(original)) return;
    const aqui = readFileSync(path.join(__dirname, "textos.ts"), "utf8").replace(/\r\n/g, "\n").split("\n").slice(1).join("\n");
    expect(aqui).toBe(readFileSync(original, "utf8").replace(/\r\n/g, "\n"));
  });
});

describe("al entrar", () => {
  it("se le para solo si CONSTA que le falta un obligatorio; si no se puede leer, entra", async () => {
    expect(hayQuePedirAlEntrar({ ok: false, fallo: "sin_tabla" })).toBe(false);
    expect(hayQuePedirAlEntrar({ ok: false, fallo: "error" })).toBe(false);
    expect(hayQuePedirAlEntrar({ ok: true, estado: { terminos: null, salud: null, ia_salud: null } })).toBe(true);
    const dado = (t: "terminos" | "salud") => ({ otorgado: true, version: VERSIONES[t], en: "2026-11-10" });
    expect(hayQuePedirAlEntrar({ ok: true, estado: { terminos: dado("terminos"), salud: dado("salud"), ia_salud: null } })).toBe(false);
  });

  it("sin la tabla (migración sin aplicar) lo dice como «sin_tabla»", async () => {
    const { c } = cliente({ data: null, error: { code: "PGRST205", message: "no table" } });
    expect(await leerMisConsentimientos(c, ATLETA)).toEqual({ ok: false, fallo: "sin_tabla" });
  });

  it("tutor por debajo de 14 años", () => {
    expect(conTutor("2015-01-01", "2026-11-10")).toBe(true);
    expect(conTutor("2000-01-01", "2026-11-10")).toBe(false);
    expect(conTutor(null, "2026-11-10")).toBe(false);
  });
});

describe("dar y retirar", () => {
  it("una fila nueva con la versión y el texto vigentes", async () => {
    const { c, from, insert } = cliente({ error: null });
    expect(await registrarConsentimiento(c, ATLETA, { tipo: "ia_salud", otorgado: false, origen: "ajustes", conTutor: false })).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("consentimientos");
    expect(insert).toHaveBeenCalledWith({
      athlete_id: ATLETA,
      tipo: "ia_salud",
      version: VERSIONES.ia_salud,
      otorgado: false,
      texto: textoDe("ia_salud", false),
      origen: "ajustes",
    });
  });

  it("solo acepta tipos conocidos y sí/no", () => {
    expect(leerCambio("salud", "no")).toEqual({ tipo: "salud", otorgado: false });
    expect(leerCambio("ia_salud", "si")).toEqual({ tipo: "ia_salud", otorgado: true });
    expect(leerCambio("otra", "si")).toBeNull();
    expect(leerCambio("salud", true)).toBeNull();
  });
});
