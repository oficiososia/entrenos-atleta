import { describe, expect, it } from "vitest";

import { construirHilo, cuandoEnLaLista, etiquetaDelDia, type Fila } from "./hilo";

interface M {
  id: string;
  cuando: string;
  autor: string;
  suelto?: boolean;
}
const leer = (m: M) => m;
const HOY = "2026-12-23";
const m = (id: string, cuando: string, autor = "dani", suelto = false): M => ({ id, cuando, autor, suelto });
const resumen = (filas: Fila<M>[]) =>
  filas.map((f) => (f.tipo === "dia" ? `dia:${f.dia} ${f.hora}` : f.tipo === "nuevos" ? `nuevos:${f.cuantos}` : `${f.mensaje.id}${f.primero ? "^" : ""}${f.ultimo ? "$" : ""}`));

describe("construirHilo", () => {
  it("vacío, sin filas", () => {
    expect(construirHilo<M>([], leer, { hoy: HOY })).toEqual([]);
  });

  it("separador con el día y la hora de Madrid al empezar y al cambiar de día", () => {
    const filas = construirHilo([m("a", "2026-12-22T17:30:00Z"), m("b", "2026-12-23T09:12:00Z")], leer, { hoy: HOY });
    expect(resumen(filas)).toEqual(["dia:Ayer 18:30", "a^$", "dia:Hoy 10:12", "b^$"]);
  });

  it("la medianoche se cuenta en Madrid, no en UTC", () => {
    const filas = construirHilo([m("a", "2026-12-22T22:50:00Z"), m("b", "2026-12-22T23:05:00Z")], leer, { hoy: HOY });
    expect(resumen(filas)).toEqual(["dia:Ayer 23:50", "a^$", "dia:Hoy 00:05", "b^$"]);
  });

  it("tras una hora de silencio vuelve a decir la hora; con menos, no", () => {
    const filas = construirHilo([m("a", "2026-12-23T09:00:00Z"), m("b", "2026-12-23T09:40:00Z"), m("c", "2026-12-23T10:40:00Z")], leer, { hoy: HOY });
    expect(resumen(filas)).toEqual(["dia:Hoy 10:00", "a^$", "b^$", "dia:Hoy 11:40", "c^$"]);
  });

  it("tandas: mismo autor y menos de diez minutos; el primero y el último se marcan", () => {
    const filas = construirHilo(
      [m("a", "2026-12-23T09:00:00Z"), m("b", "2026-12-23T09:02:00Z"), m("c", "2026-12-23T09:03:00Z"), m("d", "2026-12-23T09:04:00Z", "yo"), m("e", "2026-12-23T09:20:00Z", "yo")],
      leer,
      { hoy: HOY },
    );
    expect(resumen(filas)).toEqual(["dia:Hoy 10:00", "a^", "b", "c$", "d^$", "e^$"]);
  });

  it("un aviso del sistema corta la tanda y nunca forma una", () => {
    const filas = construirHilo([m("a", "2026-12-23T09:00:00Z"), m("s", "2026-12-23T09:01:00Z", "sistema", true), m("s2", "2026-12-23T09:01:30Z", "sistema", true), m("b", "2026-12-23T09:02:00Z")], leer, { hoy: HOY });
    expect(resumen(filas)).toEqual(["dia:Hoy 10:00", "a^$", "s^$", "s2^$", "b^$"]);
  });

  it("la raya de nuevos va delante del primero sin leer y corta la tanda", () => {
    const filas = construirHilo([m("a", "2026-12-23T09:00:00Z"), m("b", "2026-12-23T09:01:00Z"), m("c", "2026-12-23T09:02:00Z")], leer, { hoy: HOY, primerNoLeido: "b", cuantosNuevos: 2 });
    expect(resumen(filas)).toEqual(["dia:Hoy 10:00", "a^$", "nuevos:2", "b^", "c$"]);
  });

  it("sin nuevos que contar, no hay raya", () => {
    const filas = construirHilo([m("a", "2026-12-23T09:00:00Z")], leer, { hoy: HOY, primerNoLeido: "a", cuantosNuevos: 0 });
    expect(resumen(filas)).toEqual(["dia:Hoy 10:00", "a^$"]);
  });

  it("no cambia las filas ya construidas de otra llamada (cada llamada, filas nuevas)", () => {
    const mensajes = [m("a", "2026-12-23T09:00:00Z"), m("b", "2026-12-23T09:01:00Z")];
    const una = construirHilo(mensajes, leer, { hoy: HOY });
    const otra = construirHilo(mensajes.slice(0, 1), leer, { hoy: HOY });
    expect(resumen(una)).toEqual(["dia:Hoy 10:00", "a^", "b$"]);
    expect(resumen(otra)).toEqual(["dia:Hoy 10:00", "a^$"]);
  });
});

describe("etiquetaDelDia y cuandoEnLaLista", () => {
  it("hoy, ayer, esta semana, antes y otro año", () => {
    expect(etiquetaDelDia("2026-12-23T08:00:00Z", HOY)).toBe("Hoy");
    expect(etiquetaDelDia("2026-12-22T08:00:00Z", HOY)).toBe("Ayer");
    expect(etiquetaDelDia("2026-12-19T08:00:00Z", HOY)).toBe("Sábado");
    expect(etiquetaDelDia("2026-12-02T08:00:00Z", HOY)).toBe("Mié, 2 dic");
    expect(etiquetaDelDia("2025-11-02T08:00:00Z", HOY)).toBe("2 nov 2025");
    expect(etiquetaDelDia("no es una fecha", HOY)).toBe("");
  });

  it("en la lista: la hora si es de hoy; si no, el día", () => {
    expect(cuandoEnLaLista("2026-12-23T08:05:00Z", HOY)).toBe("09:05");
    expect(cuandoEnLaLista("2026-12-22T08:05:00Z", HOY)).toBe("Ayer");
    expect(cuandoEnLaLista("2026-12-19T08:05:00Z", HOY)).toBe("Sábado");
  });
});
