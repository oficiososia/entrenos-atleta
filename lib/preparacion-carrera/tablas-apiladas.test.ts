import { describe, expect, it } from "vitest";

import { esVacia, LARGO_DE_UNA_CELDA, repartoDeLaTabla } from "./tablas-apiladas";

describe("repartoDeLaTabla (las tablas del informe en el móvil)", () => {
  it("la logística se apila: «Dónde» es larga, «Cuándo» corta", () => {
    const r = repartoDeLaTabla(["Qué", "Dónde", "Cuándo"], [
      ["Salida", "Avenida de María Luisa, a la altura del Casino de la Exposición", "08:30"],
      ["Meta", "Paseo de las Delicias", "—"],
    ]);
    expect(r?.columnas.map((c) => c.larga)).toEqual([false, true, false]);
    expect(r?.columnas.map((c) => c.principal)).toEqual([false, true, false]);
  });

  it("la principal es el texto que se lee solo («Dónde»); un horario largo lleva su etiqueta («Cuándo», «Sáb 20»)", () => {
    const r = repartoDeLaTabla(["Súper", "A la salida", "Sáb 20", "Dom 21 · carrera"], [
      ["Supermercado de muestra Centro", "440 m", "09:00–21:30 (salvo festivo)", "cerrado"],
    ]);
    expect(r?.columnas.map((c) => c.principal)).toEqual([false, false, false, false]);
    const l = repartoDeLaTabla(["Qué", "Dónde", "Cuándo"], [["Dorsal", "FIBES, Palacio de Exposiciones y Congresos, Sevilla", "Vie 19 10:00–20:00 · Sáb 20 10:00–20:00"]]);
    expect(l?.columnas.map((c) => [c.larga, c.principal])).toEqual([[false, false], [true, true], [true, false]]);
  });

  it("«Tus tomas»: la primera columna de km lleva su prefijo", () => {
    const r = repartoDeLaTabla(["Km", "Tiempo", "Qué", "Hidr.", "Cafeína"], [["5", "0:25", "Tu gel · Marca de muestra · Gel de muestra Naranja", "25 g", "—"]]);
    expect(r?.columnas[0]?.prefijo).toBe("km");
    expect(r?.columnas[2]?.larga).toBe(true);
  });

  it("los avituallamientos y la carga se quedan como tabla", () => {
    expect(repartoDeLaTabla(["km", "Dan", "Desde el anterior", "Hidratos en el hueco"], [["5", "agua, isotónica, geles, barritas, fruta, frutos secos", "26–27 min", "15–25 g"]])).toBeNull();
    expect(repartoDeLaTabla(["Día", "Hora", "Comida", "Hidratos", "Por ejemplo"], [["Viernes (D-2)", "11:00", "Media mañana", "40–60 g", "un plátano mediano y un yogur de frutas de 125 g"]])).toBeNull();
  });

  it("solo cifras cortas, una columna o filas con otro número de celdas: tabla", () => {
    expect(repartoDeLaTabla(["Paso", "Tiempo", "Hora"], [["5 km", "26:25–26:39", "08:56–08:57"]])).toBeNull();
    expect(repartoDeLaTabla(["Qué"], [["x".repeat(LARGO_DE_UNA_CELDA + 1)]])).toBeNull();
    expect(repartoDeLaTabla(["Qué", "Dónde"], [["Salida", "y".repeat(40), "de más"]])).toBeNull();
    expect(repartoDeLaTabla(["Qué", "Dónde"], [])).toBeNull();
  });

  it("dos columnas: se apila si la primera es larga («Lo que puede descalificarte»), no si es corta (el día D)", () => {
    expect(repartoDeLaTabla(["Qué", "Fuente"], [["Pasar un corte fuera de tiempo 6 h desde la salida", "zurichmaratonsevilla.es"]])).not.toBeNull();
    expect(repartoDeLaTabla(["Hora", "Qué"], [["05:30–06:00", "Desayuno (comida previa), unos 125–150 g de hidratos"]])).toBeNull();
  });

  it("«Fecha» va sin etiqueta: «domingo 24 de enero» se entiende sola", () => {
    const r = repartoDeLaTabla(["Día", "Fecha", "Qué"], [["D-28", "domingo 24 de enero", "Empieza a practicar en tiradas largas los hidratos de carrera"]]);
    expect(r?.columnas.map((c) => c.sinEtiqueta)).toEqual([false, true, false]);
  });

  it("una celda «—» o vacía no se pinta", () => {
    expect(esVacia(" — ")).toBe(true);
    expect(esVacia("")).toBe(true);
    expect(esVacia("50 mg")).toBe(false);
  });
});
