import { describe, expect, it } from "vitest";

import {
  elegirMensaje,
  haceCuanto,
  inicialesDe,
  mensajesDeLasSesiones,
  type MensajeDelEntrenador,
} from "./nota-del-entrenador";

const AHORA = new Date("2026-10-28T10:00:00Z");

function m(created_at: string, over: Partial<MensajeDelEntrenador> = {}): MensajeDelEntrenador {
  return { body: "Hoy suave, que el sábado aprieta.", created_at, assignment_id: null, ...over };
}

describe("haceCuanto", () => {
  it.each([
    ["2026-10-28T09:59:40Z", "ahora"],
    ["2026-10-28T09:35:00Z", "hace 25 min"],
    ["2026-10-28T08:00:00Z", "hace 2 h"],
    ["2026-10-27T08:00:00Z", "ayer"],
    ["2026-10-24T08:00:00Z", "hace 4 días"],
    ["2026-10-28T11:00:00Z", "ahora"],
  ])("%s → %s", (iso, esperado) => {
    expect(haceCuanto(iso, AHORA)).toBe(esperado);
  });
});

describe("inicialesDe", () => {
  it("dos palabras como mucho, en mayúscula", () => {
    expect(inicialesDe("laura martín ruiz")).toBe("LM");
    expect(inicialesDe("  Álex ")).toBe("Á");
  });
});

describe("elegirMensaje", () => {
  it("sin mensajes recientes no hay nota", () => {
    expect(elegirMensaje([], null, AHORA)).toBeNull();
    expect(elegirMensaje([m("2026-10-10T10:00:00Z")], null, AHORA)).toBeNull();
    expect(elegirMensaje([m("2026-10-28T09:00:00Z", { body: "   " })], null, AHORA)).toBeNull();
  });

  it("el más reciente, salvo que haya uno anclado a la sesión en foco", () => {
    const viejo = m("2026-10-26T10:00:00Z", { assignment_id: "s1", body: "Para esta sesión" });
    const nuevo = m("2026-10-28T08:00:00Z", { body: "General" });
    expect(elegirMensaje([viejo, nuevo], null, AHORA)).toBe(nuevo);
    expect(elegirMensaje([viejo, nuevo], "s2", AHORA)).toBe(nuevo);
    expect(elegirMensaje([viejo, nuevo], "s1", AHORA)).toBe(viejo);
  });
});

describe("mensajesDeLasSesiones", () => {
  it("por sesión, el último anclado a ella; sin anclar o vacío no cuenta", () => {
    const general = m("2026-10-28T09:00:00Z", { body: "General" });
    const s1viejo = m("2026-10-01T10:00:00Z", { assignment_id: "s1", body: "Viejo" });
    const s1nuevo = m("2026-10-02T10:00:00Z", { assignment_id: "s1", body: "Nuevo" });
    const s2vacio = m("2026-10-28T08:00:00Z", { assignment_id: "s2", body: "  " });
    const otra = m("2026-10-28T08:00:00Z", { assignment_id: "s9", body: "De otro día" });
    const r = mensajesDeLasSesiones([s1nuevo, general, s1viejo, s2vacio, otra], ["s1", "s2"]);
    expect(r.get("s1")).toBe(s1nuevo);
    expect(r.has("s2")).toBe(false);
    expect(r.has("s9")).toBe(false);
    expect(r.size).toBe(1);
  });
});
