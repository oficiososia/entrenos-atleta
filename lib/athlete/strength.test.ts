import { describe, expect, it } from "vitest";

import {
  formatRest,
  formatStrengthDose,
  toStrengthItems,
  type RawStrengthItem,
} from "./strength";

/**
 * Payload REAL — copiado verbatim de la respuesta de la BD para la asignación
 * `2fece314…` (2027-05-08, fase pico → conversión). Se usa tal cual en vez de
 * un fixture inventado para que el test falle si la forma del join cambia.
 */
const REAL_PAYLOAD: RawStrengthItem[] = [
  {
    ord: 1,
    sets: 4,
    reps: 6,
    duration_s: null,
    pct_1rm: null,
    rest_s: 90,
    principal: false,
    note: null,
    strength_exercises: {
      name: "Salto al cajon",
      regimen: "contactos",
      note: "Subir saltando y BAJAR andando: la caida es la que acumula dano excentrico.",
    },
  },
  {
    ord: 2,
    sets: 4,
    reps: 5,
    duration_s: null,
    pct_1rm: 80,
    rest_s: 150,
    principal: true,
    note: null,
    strength_exercises: {
      name: "Sentadilla trasera",
      regimen: "carga",
      note: "El movimiento principal del plan. Profundidad hasta paralelo o algo mas, sin perder la curva lumbar.",
    },
  },
  {
    ord: 3,
    sets: 4,
    reps: 6,
    duration_s: null,
    pct_1rm: 80,
    rest_s: 120,
    principal: false,
    note: null,
    strength_exercises: {
      name: "Hip thrust",
      regimen: "carga",
      note: "Extension de cadera con poca carga lumbar: entra bien en semanas de mucho volumen aerobico.",
    },
  },
];

describe("toStrengthItems", () => {
  it("sin ejercicios devuelve lista vacía (sesión de resistencia)", () => {
    expect(toStrengthItems(null)).toEqual([]);
    expect(toStrengthItems(undefined)).toEqual([]);
    expect(toStrengthItems([])).toEqual([]);
  });

  it("mapea el payload real conservando la dosis línea a línea", () => {
    const items = toStrengthItems(REAL_PAYLOAD);
    expect(items).toHaveLength(3);
    expect(items.map((i) => i.name)).toEqual([
      "Salto al cajon",
      "Sentadilla trasera",
      "Hip thrust",
    ]);
    expect(items[1]!.principal).toBe(true);
    expect(items[1]!.pct_1rm).toBe(80);
  });

  it("ORDENA por `ord`: la sesión es una lista, no un conjunto", () => {
    const desordenado = [REAL_PAYLOAD[2]!, REAL_PAYLOAD[0]!, REAL_PAYLOAD[1]!];
    expect(toStrengthItems(desordenado).map((i) => i.ord)).toEqual([1, 2, 3]);
  });

  it("la pliometría llega SIN %1RM — null, nunca 0", () => {
    const salto = toStrengthItems(REAL_PAYLOAD)[0]!;
    expect(salto.regimen).toBe("contactos");
    expect(salto.pct_1rm).toBeNull();
  });

  it("el aviso de la línea gana al genérico del catálogo", () => {
    const conNota = toStrengthItems([
      { ...REAL_PAYLOAD[1]!, note: "Ojo con la rodilla derecha esta semana." },
    ]);
    expect(conNota[0]!.note).toBe("Ojo con la rodilla derecha esta semana.");
  });

  it("sin aviso propio cae al del catálogo", () => {
    expect(toStrengthItems(REAL_PAYLOAD)[1]!.note).toContain("Profundidad hasta paralelo");
  });

  it("un régimen desconocido no rompe el pintado", () => {
    const raro = toStrengthItems([
      {
        ...REAL_PAYLOAD[0]!,
        strength_exercises: { name: "X", regimen: "inventado", note: null },
      },
    ]);
    expect(raro[0]!.regimen).toBe("reps");
  });

  it("un ejercicio sin join no deja la línea sin nombre", () => {
    const huerfano = toStrengthItems([{ ...REAL_PAYLOAD[0]!, strength_exercises: null }]);
    expect(huerfano[0]!.name).toBe("Ejercicio");
  });
});

describe("formatStrengthDose", () => {
  const [salto, sentadilla] = toStrengthItems(REAL_PAYLOAD);

  it("con carga muestra el %1RM", () => {
    expect(formatStrengthDose(sentadilla!)).toBe("4 x 5 · 80% 1RM");
  });

  it("sin carga NO inventa un porcentaje", () => {
    expect(formatStrengthDose(salto!)).toBe("4 x 6");
    expect(formatStrengthDose(salto!)).not.toContain("%");
    expect(formatStrengthDose(salto!)).not.toContain("0%");
  });

  it("los isométricos van en segundos, no en repeticiones", () => {
    const plancha = toStrengthItems([
      {
        ord: 1,
        sets: 3,
        reps: null,
        duration_s: 45,
        pct_1rm: null,
        rest_s: 60,
        principal: false,
        note: null,
        strength_exercises: { name: "Plancha frontal", regimen: "tiempo", note: null },
      },
    ])[0]!;
    expect(formatStrengthDose(plancha)).toBe("3 x 45s");
  });
});

describe("formatRest", () => {
  it("usa la notación del entrenador", () => {
    expect(formatRest(90)).toBe("1m30");
    expect(formatRest(120)).toBe("2m");
    expect(formatRest(150)).toBe("2m30");
    expect(formatRest(45)).toBe("45s");
    expect(formatRest(0)).toBe("0s");
  });
});
