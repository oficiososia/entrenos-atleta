import { describe, expect, it } from "vitest";

import { cifraDeDuracion, cifrasDeLaSesion, type CifraDeSesion, type SesionParaCifras } from "./cifras-de-la-sesion";

/** Las cifras en una línea: «≈» si es según el plan, y la etiqueta entre corchetes. */
const enLinea = (c: CifraDeSesion[]) =>
  c.map((x) => `${x.segunPlan ? "≈" : ""}${x.valor} ${x.unidad} [${x.etiqueta}]`).join(" · ");

function sesion(over: Partial<SesionParaCifras>): SesionParaCifras {
  return {
    disciplina: "carrera",
    plan: { duracionS: null, distanciaM: null, tss: null },
    ejercicios: 0,
    sinDatosDelReloj: false,
    hecha: null,
    ...over,
  };
}

describe("cifraDeDuracion", () => {
  it("redondea al minuto (no trunca): minutos hasta la hora, horas desde ella", () => {
    const d = (seg: number) => {
      const c = cifraDeDuracion(seg);
      return `${c.valor} ${c.unidad}`;
    };
    expect(d(20)).toBe("20 s");
    expect(d(119)).toBe("2 min");
    expect(d(45 * 60)).toBe("45 min");
    expect(d(59 * 60 + 20)).toBe("59 min");
    expect(d(59 * 60 + 40)).toBe("1:00 h");
    expect(d(60 * 60)).toBe("1:00 h");
    expect(d(70 * 60)).toBe("1:10 h");
    expect(d(89 * 60 + 40)).toBe("1:30 h");
    expect(d(90 * 60)).toBe("1:30 h");
    expect(d(2 * 3600)).toBe("2:00 h");
    expect(d(2 * 3600 + 5 * 60)).toBe("2:05 h");
  });
});

describe("cifrasDeLaSesion", () => {
  it("pendiente: lo planificado que haya, en su orden", () => {
    const c = cifrasDeLaSesion(sesion({ plan: { duracionS: 3600, distanciaM: 11_200, tss: 74.4 } }));
    expect(enLinea(c)).toBe("1:00 h [duración] · 11,2 km [distancia] · 74 TSS [carga]");
  });

  it("lo que no tiene dato no sale: ni «—» ni ceros", () => {
    expect(cifrasDeLaSesion(sesion({ plan: { duracionS: 0, distanciaM: null, tss: 0 } }))).toEqual([]);
    expect(enLinea(cifrasDeLaSesion(sesion({ disciplina: "natacion", plan: { duracionS: 0, distanciaM: 3200, tss: null } })))).toBe(
      "3200 m [distancia]",
    );
  });

  it("la fuerza dice cuántos ejercicios", () => {
    expect(enLinea(cifrasDeLaSesion(sesion({ disciplina: null, ejercicios: 1 })))).toBe("1 ejercicio [fuerza]");
    expect(enLinea(cifrasDeLaSesion(sesion({ disciplina: null, ejercicios: 4 })))).toBe("4 ejercicios [fuerza]");
  });

  it("hecha: lo hecho, con lo planificado en la etiqueta y el mismo formato", () => {
    const c = cifrasDeLaSesion(
      sesion({
        plan: { duracionS: 3600, distanciaM: 10_000, tss: 60 },
        hecha: { tiempoS: 3_720, distanciaM: 10_340, pulsoMedio: 148.6 },
      }),
    );
    expect(enLinea(c)).toBe("1:02 h [de 1:00 h] · 10,3 km [de 10,0 km] · 149 bpm [pulso medio]");
  });

  it("hecha sin una medida: va la planificada; sin plan, solo lo hecho", () => {
    expect(
      enLinea(
        cifrasDeLaSesion(sesion({ plan: { duracionS: 1800, distanciaM: 5000, tss: null }, hecha: { tiempoS: 1700, distanciaM: null, pulsoMedio: null } })),
      ),
    ).toBe("28 min [de 30 min] · 5,0 km [planificado]");
    expect(enLinea(cifrasDeLaSesion(sesion({ hecha: { tiempoS: 2400, distanciaM: null, pulsoMedio: null } })))).toBe("40 min [tiempo]");
  });

  it("marcada sin datos del reloj: lo planificado, según el plan", () => {
    const c = cifrasDeLaSesion(sesion({ sinDatosDelReloj: true, plan: { duracionS: 119, distanciaM: 400, tss: 5 } }));
    expect(enLinea(c)).toBe("≈2 min [según el plan] · ≈400 m [según el plan]");
  });
});
