import { runInNewContext } from "node:vm";

import { describe, expect, it } from "vitest";

import { cookieDelTema, esquemaDe, esTema, guionDelTema, temaDeLaCookie } from "./tema";

const BARRAS = { light: "#f2f2f7", dark: "#000000" };

describe("el tema elegido", () => {
  it("solo acepta Sistema, Claro y Oscuro", () => {
    expect(esTema("sistema")).toBe(true);
    expect(esTema("claro")).toBe(true);
    expect(esTema("oscuro")).toBe(true);
    expect(esTema("dark")).toBe(false);
    expect(esTema(undefined)).toBe(false);
  });

  it("sale de la cookie, y sin cookie válida es Sistema", () => {
    expect(temaDeLaCookie("a=1; tema=oscuro; b=2")).toBe("oscuro");
    expect(temaDeLaCookie("tema=claro")).toBe("claro");
    expect(temaDeLaCookie("otrotema=oscuro")).toBe("sistema");
    expect(temaDeLaCookie("tema=%3Cscript%3E")).toBe("sistema");
    expect(temaDeLaCookie("")).toBe("sistema");
    expect(temaDeLaCookie(null)).toBe("sistema");
  });

  it("se resuelve a claro u oscuro; Sistema sigue al sistema", () => {
    expect(esquemaDe("claro", true)).toBe("light");
    expect(esquemaDe("oscuro", false)).toBe("dark");
    expect(esquemaDe("sistema", true)).toBe("dark");
    expect(esquemaDe("sistema", false)).toBe("light");
  });

  it("se guarda un año, para toda la app", () => {
    expect(cookieDelTema("oscuro")).toBe("tema=oscuro; path=/; max-age=31536000; SameSite=Lax");
  });
});

/** Corre el guion del `<head>` contra un documento de mentira y dice qué dejó. */
function correrGuion(cookie: string, sistemaOscuro: boolean) {
  const atributos: Record<string, string> = {};
  const insertadas: Record<string, string>[] = [];
  const documento = {
    cookie,
    documentElement: { setAttribute: (n: string, v: string) => void (atributos[n] = v) },
    head: {
      firstChild: null,
      insertBefore: (e: { atributos: Record<string, string> }) => void insertadas.push(e.atributos),
    },
    createElement: () => {
      const e = { atributos: {} as Record<string, string>, setAttribute: (n: string, v: string) => void (e.atributos[n] = v) };
      return e;
    },
  };
  const matchMedia = () => ({ matches: sistemaOscuro });
  // El guion es texto nuestro con dos colores ya validados: se corre aislado.
  runInNewContext(guionDelTema(BARRAS), { document: documento, window: { matchMedia }, matchMedia });
  return { atributos, insertadas };
}

describe("el guion del <head>", () => {
  it("sin cookie sigue al sistema y deja las barras de serie", () => {
    expect(correrGuion("", true)).toEqual({ atributos: { "data-theme": "dark", "data-tema": "sistema" }, insertadas: [] });
    expect(correrGuion("", false)).toEqual({ atributos: { "data-theme": "light", "data-tema": "sistema" }, insertadas: [] });
  });

  it("con la elección a mano manda la cookie y pone su barra", () => {
    expect(correrGuion("x=1; tema=oscuro", false)).toEqual({
      atributos: { "data-theme": "dark", "data-tema": "oscuro" },
      insertadas: [{ name: "theme-color", "data-tema-barra": "", content: "#000000" }],
    });
    expect(correrGuion("tema=claro", true)).toEqual({
      atributos: { "data-theme": "light", "data-tema": "claro" },
      insertadas: [{ name: "theme-color", "data-tema-barra": "", content: "#f2f2f7" }],
    });
  });

  it("una cookie que no es un tema cuenta como Sistema", () => {
    expect(correrGuion("tema=oscurisimo", false).atributos).toEqual({ "data-theme": "light", "data-tema": "sistema" });
    expect(correrGuion("mitema=oscuro", false).atributos).toEqual({ "data-theme": "light", "data-tema": "sistema" });
  });

  it("no deja pasar al guion nada que no sea un color", () => {
    const guion = guionDelTema({ light: '";alert(1);"', dark: "#000" });
    expect(guion).not.toContain("alert");
  });
});
