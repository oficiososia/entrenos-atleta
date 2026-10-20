import { describe, expect, it } from "vitest";

import { borrarBorrador, guardarBorrador, leerBorrador, mezclarConVacio } from "./borrador-local";

function almacen(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as unknown as Storage;
}

const roto = {
  getItem: () => {
    throw new Error("privado");
  },
  setItem: () => {
    throw new Error("cuota");
  },
  removeItem: () => {
    throw new Error("privado");
  },
} as unknown as Storage;

describe("el borrador local del alta", () => {
  it("guarda, lee y borra bajo alta:<código>", () => {
    const s = almacen();
    guardarBorrador("abc12345", { b: { first_name: "Ana" } }, s);
    expect(s.getItem("alta:abc12345")).toBe('{"b":{"first_name":"Ana"}}');
    expect(leerBorrador("abc12345", s)).toEqual({ b: { first_name: "Ana" } });
    borrarBorrador("abc12345", s);
    expect(leerBorrador("abc12345", s)).toBeNull();
  });

  it("un borrador de otro código no se mezcla", () => {
    const s = almacen();
    guardarBorrador("uno", { x: 1 }, s);
    expect(leerBorrador("dos", s)).toBeNull();
  });

  it("un JSON roto da null", () => {
    const s = almacen();
    s.setItem("alta:x", "{no");
    expect(leerBorrador("x", s)).toBeNull();
  });

  it("si el almacén lanza, no lanza nada", () => {
    expect(leerBorrador("x", roto)).toBeNull();
    expect(() => guardarBorrador("x", { a: 1 }, roto)).not.toThrow();
    expect(() => borrarBorrador("x", roto)).not.toThrow();
  });

  it("sin almacén (null) tampoco", () => {
    expect(leerBorrador("x", null)).toBeNull();
    expect(() => guardarBorrador("x", 1, null)).not.toThrow();
    expect(() => borrarBorrador("x", null)).not.toThrow();
  });

  it("mezclarConVacio conserva lo que tiene la forma del vacío y descarta el resto", () => {
    const vacio = { a: "", n: null as number | null, xs: [] as number[], o: { p: "", q: null as string | null }, tutor: null as { nombre: string } | null };
    const m = mezclarConVacio(vacio, { a: "hola", n: 3, xs: [1, 2], o: { p: "x", q: "y", extra: 1 }, tutor: { nombre: "Eva" }, otro: 1 });
    expect(m).toEqual({ a: "hola", n: 3, xs: [1, 2], o: { p: "x", q: "y" }, tutor: { nombre: "Eva" } });
    const roto = mezclarConVacio(vacio, { a: 5, n: { x: 1 }, xs: "no", o: "no", tutor: 7 });
    expect(roto).toEqual(vacio);
    expect(mezclarConVacio(vacio, null)).toEqual(vacio);
    expect(mezclarConVacio(vacio, [1])).toEqual(vacio);
  });
});

describe("la marca de «ya enviado» (enlace de grupo)", () => {
  it("se pone, se lee y no rompe sin almacén", async () => {
    const { marcarEnviado, yaEnviado } = await import("./borrador-local");
    const datos = new Map<string, string>();
    const s = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
    expect(yaEnviado("abc12345", s)).toBe(false);
    marcarEnviado("abc12345", s);
    expect(yaEnviado("abc12345", s)).toBe(true);
    expect(yaEnviado("otro1234", s)).toBe(false);
    const roto = {
      getItem: () => {
        throw new Error("privado");
      },
      setItem: () => {
        throw new Error("privado");
      },
    };
    expect(() => marcarEnviado("abc12345", roto)).not.toThrow();
    expect(yaEnviado("abc12345", roto)).toBe(false);
  });
});
