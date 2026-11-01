import { describe, expect, it } from "vitest";

import { hayHueco, MAX_SITIOS, ordenarSitios, principalDe, sitioDeFila, yaGuardado, type SitioGuardado } from "./sitios";

const s = (id: string, orden: number, principal = false, lat = 40 + orden / 10, lon = -3): SitioGuardado => ({
  id,
  nombre: id,
  lat,
  lon,
  principal,
  orden,
});

describe("el límite de 5", () => {
  it("hay hueco hasta el quinto; con cinco, no", () => {
    expect(MAX_SITIOS).toBe(5);
    expect(hayHueco([s("a", 0, true), s("b", 1), s("c", 2), s("d", 3)])).toBe(true);
    expect(hayHueco([s("a", 0, true), s("b", 1), s("c", 2), s("d", 3), s("e", 4)])).toBe(false);
  });
});

describe("un único principal", () => {
  it("el principal primero y los demás por su orden", () => {
    const r = ordenarSitios([s("puerto", 2), s("casa", 1, true), s("ruta", 0)]);
    expect(r.map((x) => x.id)).toEqual(["casa", "ruta", "puerto"]);
    expect(r.filter((x) => x.principal)).toHaveLength(1);
  });
  it("si la base trajera dos principales, manda el primero en orden y solo él", () => {
    const r = ordenarSitios([s("b", 1, true), s("a", 0, true)]);
    expect(r.map((x) => [x.id, x.principal])).toEqual([
      ["a", true],
      ["b", false],
    ]);
  });
  it("si no trajera ninguno, el primero en orden", () => {
    expect(principalDe([s("b", 1), s("a", 0)])!.id).toBe("a");
  });
  it("sin sitios, ninguno", () => {
    expect(principalDe([])).toBeNull();
  });
});

describe("yaGuardado", () => {
  it("compara a 2 decimales", () => {
    const casa = s("casa", 0, true, 40.55, -3.64);
    expect(yaGuardado([casa], { lat: 40.549, lon: -3.641 })?.id).toBe("casa");
    expect(yaGuardado([casa], { lat: 40.56, lon: -3.64 })).toBeNull();
  });
});

describe("sitioDeFila", () => {
  it("la fila de la base (numeric llega como texto)", () => {
    expect(sitioDeFila({ id: "x", nombre: "Alcobendas", lat: "40.55", lon: "-3.64", es_principal: true, orden: 0 })).toEqual({
      id: "x",
      nombre: "Alcobendas",
      lat: 40.55,
      lon: -3.64,
      principal: true,
      orden: 0,
    });
    expect(sitioDeFila({ id: 1 })).toBeNull();
  });
});
