import { describe, expect, it } from "vitest";

import { aDosDecimales, escribirPunto, leerPunto, queHacerConLaPosicion } from "./posicion-del-dispositivo";

const alcobendas = { lat: 40.55, lon: -3.64 };
const madridCentro = { lat: 40.42, lon: -3.7 }; // ~15 km
const valencia = { lat: 39.47, lon: -0.38 }; // ~300 km

describe("queHacerConLaPosicion", () => {
  it("lejos de la guardada (Valencia) → el tiempo de donde estás", () => {
    expect(queHacerConLaPosicion({ posicion: valencia, guardada: alcobendas, actual: null })).toBe("usar");
  });
  it("cerca de la guardada (a ~15 km) → se queda la guardada", () => {
    expect(queHacerConLaPosicion({ posicion: madridCentro, guardada: alcobendas, actual: null })).toBe("nada");
  });
  it("vuelve a casa con una posición puesta → la deja", () => {
    expect(queHacerConLaPosicion({ posicion: alcobendas, guardada: alcobendas, actual: valencia })).toBe("dejar");
  });
  it("lejos y ya usando casi la misma posición → nada (no repite)", () => {
    expect(
      queHacerConLaPosicion({ posicion: { lat: 39.48, lon: -0.38 }, guardada: alcobendas, actual: valencia }),
    ).toBe("nada");
  });
  it("lejos y se ha movido a otra ciudad → la nueva", () => {
    expect(queHacerConLaPosicion({ posicion: { lat: 41.39, lon: 2.17 }, guardada: alcobendas, actual: valencia })).toBe("usar");
  });
  it("sin posición (sin permiso o sin API, Safari): la guardada; si había una puesta, se quita", () => {
    expect(queHacerConLaPosicion({ posicion: null, guardada: alcobendas, actual: null })).toBe("nada");
    expect(queHacerConLaPosicion({ posicion: null, guardada: alcobendas, actual: valencia })).toBe("dejar");
  });
  it("sin localidad guardada no se hace nada (sale la invitación)", () => {
    expect(queHacerConLaPosicion({ posicion: valencia, guardada: null, actual: null })).toBe("nada");
  });
});

describe("aDosDecimales", () => {
  it("redondea a 2 decimales", () => {
    expect(aDosDecimales({ lat: 40.54746, lon: -3.64197 })).toEqual({ lat: 40.55, lon: -3.64 });
  });
});

describe("la cookie: escribirPunto / leerPunto", () => {
  it("ida y vuelta, a 2 decimales", () => {
    expect(escribirPunto({ lat: 39.4699, lon: -0.3763 })).toBe("39.47,-0.38");
    expect(leerPunto("39.47,-0.38")).toEqual({ lat: 39.47, lon: -0.38 });
  });
  it("cualquier otra cosa → null (más decimales, fuera de rango, basura)", () => {
    expect(leerPunto("39.4699,-0.3763")).toBeNull();
    expect(leerPunto("95,0")).toBeNull();
    expect(leerPunto("hola")).toBeNull();
    expect(leerPunto(undefined)).toBeNull();
  });
});
