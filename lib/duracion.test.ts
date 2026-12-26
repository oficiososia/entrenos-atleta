import { describe, expect, it } from "vitest";

import { duracionAlMinuto, duracionDelPaso, partesDeDuracion } from "./duracion";

describe("duracionAlMinuto", () => {
  it.each([
    [0, "0 min"],
    [20, "20 s"], // unos segundos no son «0 min»
    [30, "1 min"],
    [2700, "45 min"],
    [3569, "59 min"],
    [3570, "1:00 h"], // redondea al minuto antes de elegir la unidad
    [3600, "1:00 h"],
    [5220, "1:27 h"],
    [9 * 3600 + 300, "9:05 h"],
    [120 * 3600, "120:00 h"],
  ])("%i s → «%s»", (s, texto) => expect(duracionAlMinuto(s)).toBe(texto));
});

describe("duracionDelPaso", () => {
  it.each([
    [45, "45 s"],
    [90, "1:30 min"],
    [600, "10 min"],
    [3600, "1:00 h"],
    [4500, "1:15 h"],
  ])("%i s → «%s»", (s, texto) => expect(duracionDelPaso(s)).toBe(texto));
});

it("la cifra y la unidad por separado", () => {
  expect(partesDeDuracion(4200, true)).toEqual({ valor: "1:10", unidad: "h" });
});
