import { describe, expect, it } from "vitest";

import {
  accionPrincipal,
  cifrasDeLaFicha,
  cifrasDelEncadenado,
  claseDeFicha,
  entradaElegida,
  entradasDelDia,
  fechaLarga,
  ifDelPlan,
  type SesionDeFicha,
} from "./ficha";

function sesion(parcial: Partial<SesionDeFicha> & { id: string }): SesionDeFicha {
  return {
    scheduled_time: null,
    status: "planned",
    title: "Sesión",
    discipline_code: null,
    description: "",
    structure: null,
    strength: [],
    bloques: null,
    planned: null,
    planned_tss: null,
    actividades_emparejadas: [],
    ...parcial,
  };
}

const PASOS = { steps: [{ type: "interval" as const, duration_s: 600, target: { zone: "Z2" } }] };

const bici = sesion({ id: "b", discipline_code: "ciclismo", structure: PASOS, planned: { duration_s: 4500 }, planned_tss: 88 });
const carrera = sesion({ id: "c", discipline_code: "carrera", structure: PASOS, planned: { duration_s: 3000, distance_m: 10000 }, planned_tss: 62 });
const agua = sesion({ id: "n", discipline_code: "natacion", structure: { ...PASOS, pool_length_m: 25 }, planned: { duration_s: 3000, distance_m: 2400 } });
const fuerza = sesion({ id: "f", strength: [{ sets: 3 }, { sets: 3 }, { sets: 4 }], planned: { duration_s: 2700 } });
const texto = sesion({ id: "t", discipline_code: "carrera", description: "Rodaje suave por sensaciones.", planned: { duration_s: 2400 } });

describe("fechaLarga", () => {
  it("dice el día de la semana, el día y el mes", () => {
    expect(fechaLarga("2026-12-24")).toBe("Jueves 24 de diciembre");
    expect(fechaLarga("2026-03-01")).toBe("Domingo 1 de marzo");
  });
});

describe("ifDelPlan", () => {
  it("sale de las dos cifras que sí se guardan", () => {
    // 75 min a IF 0,84 son 88 TSS.
    expect(ifDelPlan(88, 4500)).toBe("0,84");
  });
  it("sin una de las dos, o si no es creíble, no hay IF", () => {
    expect(ifDelPlan(null, 4500)).toBeNull();
    expect(ifDelPlan(88, 0)).toBeNull();
    expect(ifDelPlan(900, 600)).toBeNull();
  });
});

describe("claseDeFicha", () => {
  it("cada disciplina tiene su versión, y sin pasos, la de texto", () => {
    expect(claseDeFicha(bici)).toBe("bici");
    expect(claseDeFicha(carrera)).toBe("carrera");
    expect(claseDeFicha(agua)).toBe("natacion");
    expect(claseDeFicha(fuerza)).toBe("fuerza");
    expect(claseDeFicha(texto)).toBe("texto");
  });
});

describe("cifrasDeLaFicha", () => {
  const etiquetas = (s: SesionDeFicha) => cifrasDeLaFicha(s).map((c) => `${c.etiqueta} ${c.valor}${c.unidad ? ` ${c.unidad}` : ""}`);

  it("bici: duración, TSS e IF", () => {
    expect(etiquetas(bici)).toEqual(["Duración 1:15 h", "TSS 88", "IF 0,84"]);
  });
  it("carrera: duración, distancia y TSS", () => {
    expect(etiquetas(carrera)).toEqual(["Duración 50 min", "Distancia 10 km", "TSS 62"]);
  });
  it("natación: total en metros, duración y piscina", () => {
    expect(etiquetas(agua)).toEqual(["Total 2.400 m", "Duración 50 min", "Piscina 25 m"]);
  });
  it("fuerza: ejercicios, series y duración", () => {
    expect(etiquetas(fuerza)).toEqual(["Ejercicios 3", "Series 10", "Duración 45 min"]);
  });
  it("solo texto: la duración y «Sin detallar»", () => {
    expect(etiquetas(texto)).toEqual(["Duración 40 min", "Pasos Sin detallar"]);
  });
  it("lo que no tiene dato no sale", () => {
    expect(etiquetas(sesion({ id: "x", discipline_code: "ciclismo", structure: PASOS }))).toEqual([]);
  });
});

describe("el día", () => {
  it("una bici seguida de carrera es una sola ficha", () => {
    const entradas = entradasDelDia([bici, carrera, fuerza]);
    expect(entradas.map((e) => e.etiqueta)).toEqual(["Bici + Carrera", "Fuerza"]);
    expect(entradas[0]).toMatchObject({ id: "b", encadenado: true });
    expect(entradas[0]!.sesiones.map((s) => s.id)).toEqual(["b", "c"]);
    expect(cifrasDelEncadenado(entradas[0]!.sesiones).map((c) => `${c.etiqueta} ${c.valor} ${c.unidad}`)).toEqual([
      "Duración 2:05 h",
      "Bici 1:15 h",
      "Carrera 50 min",
    ]);
  });

  it("dos del mismo deporte se numeran", () => {
    const otra = { ...carrera, id: "c2" };
    expect(entradasDelDia([carrera, otra]).map((e) => e.etiqueta)).toEqual(["Carrera 1", "Carrera 2"]);
  });

  it("se enseña la pedida; sin pedir, la primera pendiente", () => {
    const hecha = { ...agua, status: "completed" };
    const entradas = entradasDelDia([hecha, fuerza]);
    expect(entradaElegida(entradas, null)?.id).toBe("f");
    expect(entradaElegida(entradas, "n")?.id).toBe("n");
    expect(entradaElegida(entradas, "no-existe")?.id).toBe("f");
    expect(entradaElegida(entradasDelDia([bici, carrera]), "c")?.id).toBe("b");
    expect(entradaElegida([], null)).toBeNull();
  });
});

describe("accionPrincipal", () => {
  const hoy = { fecha: "2026-12-23", hoy: "2026-12-23", conEntrenador: true };

  it("la fuerza se empieza, lo que tiene pasos se descarga", () => {
    expect(accionPrincipal(fuerza, hoy)).toBe("empezar-fuerza");
    expect(accionPrincipal(bici, hoy)).toBe("descargar");
  });
  it("solo texto: preguntar al entrenador, si lo tiene", () => {
    expect(accionPrincipal(texto, hoy)).toBe("preguntar");
    expect(accionPrincipal(texto, { ...hoy, conEntrenador: false })).toBe("marcar-hecha");
  });
  it("un día pasado ya no se descarga: se marca", () => {
    expect(accionPrincipal(bici, { ...hoy, fecha: "2026-12-20" })).toBe("marcar-hecha");
  });
  it("hecha con actividad, se va a verla; omitida, se reabre", () => {
    const hecha = { ...bici, status: "completed", actividades_emparejadas: [{ activity: { id: "a1" } }] };
    expect(accionPrincipal(hecha, hoy)).toBe("ver-actividad");
    expect(accionPrincipal({ ...bici, status: "completed" }, hoy)).toBeNull();
    expect(accionPrincipal({ ...bici, status: "skipped" }, hoy)).toBe("reabrir");
  });
});
