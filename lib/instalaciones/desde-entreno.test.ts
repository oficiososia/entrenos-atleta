import { describe, expect, it } from "vitest";

import type { Exigencia } from "@/lib/rutas/exigencia";

import { destinosParaSesion, tituloDeSesion, type SesionDelDia } from "./desde-entreno";

/** 6×3' en Z4 → 783 m llanos. La exigencia que sale de una sesión real. */
const SERIES: Exigencia = {
  etiqueta: "6×3' en Z4",
  zona: "Z4",
  repeticiones: 6,
  largoM: 783,
  pendiente: { min: -2, max: 2 },
  origen: "tiempo",
};

const CUESTAS: Exigencia = {
  ...SERIES,
  etiqueta: "8×1' en cuesta",
  largoM: 260,
  pendiente: { min: 5, max: 7 },
};

function sesion(parcial: Partial<SesionDelDia>): SesionDelDia {
  return { discipline: null, ejerciciosDeFuerza: 0, exigencia: null, ...parcial };
}

const claves = (s: SesionDelDia) => destinosParaSesion(s).map((d) => d.clave);

describe("destinosParaSesion", () => {
  it("natación va a la piscina, y solo ahí", () => {
    expect(claves(sesion({ discipline: "natacion" }))).toEqual(["piscina"]);
  });

  it("fuerza va al gimnasio", () => {
    expect(claves(sesion({ ejerciciosDeFuerza: 6 }))).toEqual(["gimnasio"]);
  });

  it("carrera CON series ofrece las dos: pista o calle", () => {
    // Es la única decisión que se le devuelve al atleta, porque las dos
    // respuestas son buenas y depende del día.
    expect(claves(sesion({ discipline: "carrera", exigencia: SERIES }))).toEqual([
      "pista",
      "tramos",
    ]);
  });

  it("carrera SIN series no pregunta nada: la pista y ya", () => {
    expect(claves(sesion({ discipline: "carrera" }))).toEqual(["pista"]);
  });

  it("bici con series dimensionables va a tramos", () => {
    expect(claves(sesion({ discipline: "ciclismo", exigencia: SERIES }))).toEqual(["tramos"]);
  });

  it("bici SIN exigencia no ofrece nada", () => {
    // Sus zonas son vatios y la potencia no da velocidad: mandar al atleta a
    // una pantalla que se disculpa es peor que no ofrecerle nada.
    expect(claves(sesion({ discipline: "ciclismo" }))).toEqual([]);
  });

  it("día de descanso no ofrece nada", () => {
    expect(destinosParaSesion(null)).toEqual([]);
    expect(claves(sesion({}))).toEqual([]);
  });
});

describe("el detalle del destino dice la medida real", () => {
  it("llano: «De 783 m en llano»", () => {
    const tramos = destinosParaSesion(sesion({ discipline: "ciclismo", exigencia: SERIES }))[0];
    expect(tramos.detalle).toBe("De 783 m en llano");
  });

  it("cuesta: repite la ventana que pidió el entrenador", () => {
    const tramos = destinosParaSesion(sesion({ discipline: "ciclismo", exigencia: CUESTAS }))[0];
    expect(tramos.detalle).toBe("De 260 m en cuesta del 5 al 7%");
  });

  it("el href de cada destino lleva ya el tipo elegido", () => {
    const [pista, tramos] = destinosParaSesion(
      sesion({ discipline: "carrera", exigencia: SERIES }),
    );
    expect(pista.href).toBe("/donde-entrenar?en=interior&tipo=pista-atletismo");
    expect(tramos.href).toBe("/donde-entrenar?en=aire-libre");
  });
});

describe("tituloDeSesion", () => {
  it("con series, el título dice cuáles", () => {
    expect(tituloDeSesion(sesion({ discipline: "carrera", exigencia: SERIES }))).toBe(
      "Hoy toca carrera: 6×3' en Z4",
    );
  });

  it("sin series, solo la disciplina", () => {
    expect(tituloDeSesion(sesion({ discipline: "carrera" }))).toBe("Hoy toca carrera");
    expect(tituloDeSesion(sesion({ discipline: "natacion" }))).toBe("Hoy toca natación");
    expect(tituloDeSesion(sesion({ ejerciciosDeFuerza: 4 }))).toBe("Hoy toca fuerza");
  });

  it("sin nada que ofrecer, no hay título", () => {
    expect(tituloDeSesion(sesion({}))).toBeNull();
    expect(tituloDeSesion(null)).toBeNull();
  });
});
