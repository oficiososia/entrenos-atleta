import { describe, expect, it } from "vitest";

import type { CalendarActivity, CalendarAssignment, CalendarDay } from "@/lib/athlete/calendar";

import { diaDeLaAgenda, marcaDelEntreno, piezasDelDia, textoDelDiaVacio } from "./agenda";

const HOY = "2026-12-23";

function entreno(p: Partial<CalendarAssignment> & { id: string }): CalendarAssignment {
  return {
    status: "planned",
    discipline_code: "carrera",
    title: "Rodaje",
    tipo: null,
    structure: null,
    planned: { duration_s: 3000, distance_m: 9000 } as CalendarAssignment["planned"],
    planned_tss: null,
    primary_match: null,
    compliance: "pending",
    compliance_pct: null,
    scheduled_time: null,
    ...p,
  };
}

function actividad(p: Partial<CalendarActivity> & { id: string }): CalendarActivity {
  return { name: null, sport_type: null, discipline_code: "carrera", moving_time_s: 2100, distance_m: 6200, ...p };
}

function dia(fecha: string, assignments: CalendarAssignment[], loose: CalendarActivity[] = []): CalendarDay {
  return { date: fecha, assignments, loose_activities: loose };
}

describe("la gramática de los puntos", () => {
  it("lleno = hecho, aro = por hacer, tachado = no realizado", () => {
    expect(marcaDelEntreno("ok")).toBe("hecho");
    expect(marcaDelEntreno("partial")).toBe("hecho");
    expect(marcaDelEntreno("hecho")).toBe("hecho");
    expect(marcaDelEntreno("pending")).toBe("plan");
    expect(marcaDelEntreno("missed")).toBe("no-hecho");
  });

  it("lo suelto es un cuadrado (sin plan) y va detrás de lo planificado", () => {
    const d = diaDeLaAgenda("2026-12-21", dia("2026-12-21", [entreno({ id: "a", compliance: "ok" })], [actividad({ id: "i1" })]), HOY);
    expect(d.puntos.map((p) => p.marca)).toEqual(["hecho", "sin-plan"]);
    expect(d.sesiones[1]).toMatchObject({ tipo: "suelta", estado: { tono: "sin-plan", texto: "Sin plan" } });
  });

  it("caben tres puntos; con más, el «+»", () => {
    const d = diaDeLaAgenda(
      "2026-12-09",
      dia("2026-12-09", ["a", "b", "c", "d"].map((id) => entreno({ id, discipline_code: "natacion" }))),
      HOY,
    );
    expect(d.puntos).toHaveLength(3);
    expect(d.mas).toBe(true);
    expect(d.sesiones).toHaveLength(4);
  });

  it("con carrera caben dos y la casilla dice la carrera", () => {
    const d = diaDeLaAgenda(
      "2026-12-31",
      dia("2026-12-31", ["a", "b", "c"].map((id) => entreno({ id }))),
      HOY,
      [{ nombre: "Duatlón de Logroño", prioridad: "A" }],
    );
    expect(d.puntos).toHaveLength(2);
    expect(d.mas).toBe(true);
    expect(d.etiqueta).toContain("carrera A: Duatlón de Logroño");
  });
});

describe("el encadenado (bici seguida de carrera)", () => {
  const bici = entreno({ id: "b", discipline_code: "ciclismo", scheduled_time: "09:00", compliance: "ok", planned: { duration_s: 7200 } as CalendarAssignment["planned"], primary_match: actividad({ id: "x", discipline_code: "ciclismo", moving_time_s: 7320 }) });
  const carrera = entreno({ id: "c", discipline_code: "carrera", scheduled_time: "11:00", compliance: "ok", planned: { duration_s: 1500 } as CalendarAssignment["planned"], primary_match: actividad({ id: "y", moving_time_s: 1560 }) });
  const piscina = entreno({ id: "p", discipline_code: "natacion", scheduled_time: "18:00", compliance: "missed" });

  it("cuenta como UNA sesión y un punto, aunque lleguen desordenados", () => {
    const d = diaDeLaAgenda("2026-12-19", dia("2026-12-19", [piscina, carrera, bici]), HOY);
    expect(d.puntos.map((p) => p.tipo)).toEqual(["encadenado", "uno"]);
    expect(d.sesiones[0]).toMatchObject({
      tipo: "encadenado",
      titulo: "Encadenado",
      antetitulo: "Ciclismo → Carrera",
      compartido: "b",
      estado: { tono: "ok", texto: "Cumplido" },
    });
    // 2 h 02 + 26 min hechos de 2 h + 25 min.
    expect(d.sesiones[0].medidas).toEqual([{ hecho: "2:28", plan: "2:25" }]);
    expect(d.sesiones[1].estado).toEqual({ tono: "mal", texto: "No realizado" });
    expect(d.etiqueta).toBe("Sábado 19 de diciembre: 2 sesiones, 1 hecha, 1 no realizada");
  });

  it("una carrera antes de la bici no es encadenado", () => {
    const piezas = piezasDelDia([
      entreno({ id: "c", discipline_code: "carrera", scheduled_time: "08:00" }),
      entreno({ id: "b", discipline_code: "ciclismo", scheduled_time: "10:00" }),
    ]);
    expect(piezas.map((p) => p.tipo)).toEqual(["uno", "uno"]);
  });

  it("a medias es parcial y su punto, lleno", () => {
    const d = diaDeLaAgenda("2026-12-23", dia("2026-12-23", [{ ...bici }, { ...carrera, compliance: "pending", primary_match: null }]), HOY);
    expect(d.puntos[0]).toMatchObject({ tipo: "encadenado", marca: "hecho" });
    expect(d.sesiones[0].estado.tono).toBe("parcial");
  });
});

describe("la lista del día", () => {
  it("lo de hoy por hacer dice «Hoy»; lo de otro día, «Pendiente»", () => {
    expect(diaDeLaAgenda(HOY, dia(HOY, [entreno({ id: "a" })]), HOY).sesiones[0].estado.texto).toBe("Hoy");
    expect(diaDeLaAgenda("2026-12-24", dia("2026-12-24", [entreno({ id: "a" })]), HOY).sesiones[0].estado.texto).toBe("Pendiente");
  });

  it("compara lo hecho con lo puesto y deja el icono lleno solo si está hecho", () => {
    const d = diaDeLaAgenda(
      "2026-12-22",
      dia("2026-12-22", [
        entreno({ id: "a", compliance: "ok", primary_match: actividad({ id: "i", moving_time_s: 2760, distance_m: 9000 }) }),
        entreno({ id: "b" }),
      ]),
      HOY,
    );
    expect(d.sesiones[0].medidas).toEqual([{ hecho: "0:46", plan: "0:50" }, { hecho: "9,0 km", plan: null }]);
    expect(d.sesiones.map((s) => s.hueco)).toEqual([false, true]);
  });

  it("la fuerza sin disciplina es fuerza, no «actividad»", () => {
    const d = diaDeLaAgenda(
      "2026-12-21",
      dia("2026-12-21", [entreno({ id: "f", discipline_code: null, title: "Fuerza A", strength: [{}] as unknown as CalendarAssignment["strength"] })]),
      HOY,
    );
    expect(d.sesiones[0].deporte).toBe("fuerza");
    expect(d.puntos[0]).toMatchObject({ tipo: "uno", deporte: "fuerza" });
  });

  it("la que no consta que hiciera abre la sesión sin hacer; la omitida y el encadenado, su ficha", () => {
    const d = diaDeLaAgenda(
      "2026-12-19",
      dia("2026-12-19", [
        entreno({ id: "perdida", discipline_code: "natacion", compliance: "missed" }),
        entreno({ id: "omitida", discipline_code: "natacion", status: "skipped", compliance: "missed" }),
        entreno({ id: "sin-dato", discipline_code: "natacion", compliance: "sin-dato" }),
      ]),
      HOY,
    );
    // Las tres dicen que no se hizo o que no se sabe; solo de una no consta nada.
    expect(d.sesiones.map((s) => [s.clave, s.estado.texto, s.sinHacer])).toEqual([
      ["perdida", "No realizado", true],
      ["omitida", "No realizado", false],
      ["sin-dato", "Sin datos", false],
    ]);
    const doble = diaDeLaAgenda(
      "2026-12-20",
      dia("2026-12-20", [
        entreno({ id: "b", discipline_code: "ciclismo", scheduled_time: "09:00", compliance: "missed" }),
        entreno({ id: "c", discipline_code: "carrera", scheduled_time: "11:00", compliance: "missed" }),
      ]),
      HOY,
    );
    // Los dos tramos se ven juntos en su ficha, que ya dice que no consta.
    expect(doble.sesiones.map((s) => [s.tipo, s.estado.texto, s.sinHacer])).toEqual([["encadenado", "No realizado", false]]);
  });

  it("un día vacío lo dice", () => {
    const d = diaDeLaAgenda("2026-12-25", undefined, HOY);
    expect(d.sesiones).toEqual([]);
    expect(d.etiqueta).toBe("Viernes 25 de diciembre: sin entrenos");
  });
});

describe("textoDelDiaVacio", () => {
  it("hoy no va en pasado y ofrece subir; ayer sí va en pasado; mañana, «aún»", () => {
    expect(textoDelDiaVacio(HOY, HOY)).toEqual({ titulo: "Sin plan para hoy", texto: "Si entrenas por tu cuenta, súbelo y contará.", subir: true });
    expect(textoDelDiaVacio("2026-12-22", HOY)).toEqual({ titulo: "Sin entrenos", texto: "No hubo plan ni actividad.", subir: false });
    expect(textoDelDiaVacio("2026-12-24", HOY)).toMatchObject({ titulo: "Aún sin plan", subir: false });
  });
});
