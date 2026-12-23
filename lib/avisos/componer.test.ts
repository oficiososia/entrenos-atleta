import { describe, expect, it } from "vitest";

import {
  agrupar,
  componerAvisos,
  delDia,
  diaEnMadrid,
  diasEntre,
  elDia,
  nombreEnFrase,
  resumen,
  SIN_FUENTES,
  type Fuentes,
} from "./componer";
import { TOPE_DE_AVISOS } from "./modelo";

/** Miércoles 23 de diciembre de 2026, 19:30 en Madrid. */
const AHORA = new Date("2026-12-23T18:30:00Z");

function fuentes(parcial: Partial<Fuentes>): Fuentes {
  return { ...SIN_FUENTES, entrenador: "Borja", ...parcial };
}

const SESION = "aaaaaaaa-0000-4000-8000-000000000001";

describe("días en Madrid", () => {
  it("el día cambia a medianoche de Madrid, no de UTC", () => {
    expect(diaEnMadrid(new Date("2026-12-23T22:59:00Z"))).toBe("2026-12-23");
    expect(diaEnMadrid(new Date("2026-12-23T23:00:00Z"))).toBe("2026-12-24");
    expect(diaEnMadrid(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
    expect(diaEnMadrid(new Date("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
  });

  it("cuenta días entre fechas, también de un año a otro", () => {
    expect(diasEntre("2026-12-23", "2026-12-23")).toBe(0);
    expect(diasEntre("2026-12-23", "2027-01-03")).toBe(11);
    expect(diasEntre("2026-12-23", "2026-12-20")).toBe(-3);
  });

  it("dice el día como se habla", () => {
    expect(delDia("2026-12-23", "2026-12-23")).toBe("de hoy");
    expect(delDia("2026-12-22", "2026-12-23")).toBe("de ayer");
    expect(delDia("2026-12-24", "2026-12-23")).toBe("de mañana");
    expect(delDia("2026-12-21", "2026-12-23")).toBe("del lunes");
    expect(delDia("2027-01-03", "2026-12-23")).toBe("del 3 de enero");
    expect(elDia("2026-12-26", "2026-12-23")).toBe("el sábado");
    expect(elDia("2026-12-24", "2026-12-23")).toBe("mañana");
  });
});

describe("piezas", () => {
  it("resume un mensaje en una línea y lo corta con puntos suspensivos", () => {
    expect(resumen("  Buen\n\ntrabajo   hoy ")).toBe("Buen trabajo hoy");
    expect(resumen("")).toBeNull();
    expect(resumen("a".repeat(300))?.length).toBe(180);
    expect(resumen("a".repeat(300))?.endsWith("…")).toBe(true);
  });

  it("usa el nombre de pila, o «Tu entrenador» si no hay nombre", () => {
    expect(nombreEnFrase("Borja Pérez")).toBe("Borja");
    expect(nombreEnFrase("Tu entrenador")).toBe("Tu entrenador");
    expect(nombreEnFrase(null)).toBe("Tu entrenador");
  });
});

describe("comentarios de tu entrenador", () => {
  it("un mensaje suelto del chat no es un aviso: lo cuenta el globo del chat", () => {
    const avisos = componerAvisos(
      fuentes({
        mensajes: [
          { id: "11111111-aaaa", body: "Primero", created_at: "2026-12-23T08:00:00Z", read_at: "2026-12-23T08:05:00Z", assignment_id: null },
          { id: "22222222-bbbb", body: "Segundo", created_at: "2026-12-23T17:00:00Z", read_at: null, assignment_id: null },
          { id: "33333333-cccc", body: "En tu sesión", created_at: "2026-12-22T10:00:00Z", read_at: null, assignment_id: SESION },
        ],
        sesiones: [{ id: SESION, scheduled_date: "2026-12-22", disciplina: "ciclismo" }],
      }),
      AHORA,
    );
    expect(avisos.map((a) => [a.id, a.tipo])).toEqual([["c33333333", "comentario"]]);
  });

  it("varios comentarios en la misma sesión son un aviso, con el último; leído si lo están todos", () => {
    const avisos = componerAvisos(
      fuentes({
        mensajes: [
          { id: "77777777", body: "El primero", created_at: "2026-12-23T08:00:00Z", read_at: "2026-12-23T08:05:00Z", assignment_id: SESION },
          { id: "88888888", body: "El último", created_at: "2026-12-23T17:00:00Z", read_at: null, assignment_id: SESION },
        ],
        sesiones: [{ id: SESION, scheduled_date: "2026-12-22", disciplina: "ciclismo" }],
      }),
      AHORA,
    );
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ id: "c88888888", detalle: "El último", leidoEnOrigen: false });
  });

  it("un comentario en una sesión dice cuál y lleva a su ficha", () => {
    const [aviso] = componerAvisos(
      fuentes({
        mensajes: [{ id: "44444444-dddd", body: "Muy bien los cambios de ritmo", created_at: "2026-12-23T12:00:00Z", read_at: null, assignment_id: SESION }],
        sesiones: [{ id: SESION, scheduled_date: "2026-12-22", disciplina: "ciclismo" }],
      }),
      AHORA,
    );
    expect(aviso).toMatchObject({
      id: "c44444444",
      tipo: "comentario",
      titulo: "Borja ha comentado tu sesión de bici de ayer",
      detalle: "Muy bien los cambios de ritmo",
      href: `/calendario/dia/2026-12-22?sesion=${SESION}&desde=avisos`,
      accion: "Ver la sesión",
      disciplina: "ciclismo",
    });
  });

  it("sin la sesión (ya no está en el plan), el comentario lleva al chat", () => {
    const [aviso] = componerAvisos(
      fuentes({ mensajes: [{ id: "55555555", body: "Ojo", created_at: "2026-12-23T12:00:00Z", read_at: null, assignment_id: SESION }] }),
      AHORA,
    );
    expect(aviso).toMatchObject({ titulo: "Borja ha comentado una sesión tuya", href: "/coach?desde=avisos", accion: "Abrir el chat" });
  });

  it("lo de hace más de 14 días ya no es un aviso", () => {
    const avisos = componerAvisos(
      fuentes({ mensajes: [{ id: "66666666", body: "Viejo", created_at: "2026-12-01T12:00:00Z", read_at: null, assignment_id: SESION }] }),
      AHORA,
    );
    expect(avisos).toEqual([]);
  });
});

describe("sesiones nuevas", () => {
  it("una sola lleva a su ficha y dice para cuándo", () => {
    const [aviso] = componerAvisos(
      fuentes({ nuevas: [{ id: SESION, scheduled_date: "2026-12-26", created_at: "2026-12-23T09:00:00Z" }] }),
      AHORA,
    );
    expect(aviso).toMatchObject({
      tipo: "plan",
      titulo: "Tienes una sesión nueva para el sábado",
      href: `/calendario/dia/2026-12-26?sesion=${SESION}&desde=avisos`,
      accion: "Ver la sesión",
    });
  });

  it("las de un mismo día de alta van juntas y llevan al calendario", () => {
    const avisos = componerAvisos(
      fuentes({
        nuevas: [
          { id: "aaaaaaaa-1", scheduled_date: "2026-12-28", created_at: "2026-12-22T20:00:00Z" },
          { id: "bbbbbbbb-2", scheduled_date: "2026-12-29", created_at: "2026-12-22T20:00:01Z" },
          { id: "cccccccc-3", scheduled_date: "2027-01-03", created_at: "2026-12-22T20:00:02Z" },
          // Una sesión de un día ya pasado no se anuncia.
          { id: "dddddddd-4", scheduled_date: "2026-12-21", created_at: "2026-12-22T20:00:03Z" },
        ],
      }),
      AHORA,
    );
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({
      id: "pcccccccc3",
      titulo: "Tienes 3 sesiones nuevas en tu plan",
      detalle: "La primera, el lunes. La última, el 3 de enero.",
      href: "/calendario?ym=2026-12&dia=2026-12-28",
      accion: "Ver el calendario",
    });
  });
});

describe("insignias y carreras", () => {
  it("una insignia ganada lleva a la vitrina", () => {
    const [aviso] = componerAvisos(
      fuentes({ insignias: [{ id: "eeeeeeee-5", titulo: "8 semanas seguidas", ganada_en: "2026-12-21T07:00:00Z" }] }),
      AHORA,
    );
    expect(aviso).toMatchObject({
      id: "ieeeeeeee",
      titulo: "Has ganado una insignia",
      detalle: "8 semanas seguidas",
      href: "/grupo#grupo-insignias",
    });
  });

  it("la carrera avisa en el último hito cruzado, con la fecha de ese día", () => {
    const dar = (event_date: string) =>
      componerAvisos(fuentes({ carreras: [{ id: "ffffffff-6", name: "Triatlón de Logroño", event_date }] }), AHORA)[0];

    // A 11 días: el hito de dos semanas, cruzado hace 3 días.
    expect(dar("2027-01-03")).toMatchObject({
      id: "rffffffff14",
      titulo: "Quedan dos semanas para Triatlón de Logroño",
      detalle: "Domingo 3 de enero.",
      cuando: "2026-12-20T06:00:00.000Z",
      href: "/preparar-carrera?desde=avisos",
    });
    expect(dar("2026-12-28").titulo).toBe("Queda una semana para Triatlón de Logroño");
    expect(dar("2026-12-26").titulo).toBe("Quedan 3 días para Triatlón de Logroño");
    expect(dar("2026-12-24").titulo).toBe("Mañana es Triatlón de Logroño");
    expect(dar("2026-12-23").titulo).toBe("Hoy es Triatlón de Logroño");
  });

  it("ni las pasadas ni las de dentro de más de dos semanas avisan", () => {
    const avisos = componerAvisos(
      fuentes({
        carreras: [
          { id: "1", name: "Pasada", event_date: "2026-12-22" },
          { id: "2", name: "Lejana", event_date: "2027-01-07" },
        ],
      }),
      AHORA,
    );
    expect(avisos).toEqual([]);
  });

  it("un hito de hoy antes de las 7 no cae en el futuro", () => {
    const temprano = new Date("2026-12-23T04:00:00Z");
    const [aviso] = componerAvisos(fuentes({ carreras: [{ id: "9", name: "La Carrera", event_date: "2026-12-23" }] }), temprano);
    expect(Date.parse(aviso.cuando)).toBeLessThanOrEqual(temprano.getTime());
  });
});

describe("todo junto", () => {
  it("lo último primero, sin repetidos y sin pasar del tope", () => {
    const mensajes = Array.from({ length: 13 }, (_, i) => ({
      id: `${String(i).padStart(8, "0")}`,
      body: `Mensaje ${i}`,
      created_at: new Date(AHORA.getTime() - i * 86_400_000 - 3_600_000).toISOString(),
      read_at: null,
      assignment_id: `s${String(i).padStart(7, "0")}`,
    }));
    const nuevas = Array.from({ length: 40 }, (_, i) => ({
      id: `n${String(i).padStart(7, "0")}`,
      scheduled_date: "2026-12-30",
      // Cada una, dada de alta un día distinto dentro de la ventana.
      created_at: new Date(AHORA.getTime() - (i % 13) * 86_400_000 - 7_200_000).toISOString(),
    }));
    const avisos = componerAvisos(fuentes({ mensajes, nuevas }), AHORA);
    expect(avisos.length).toBeLessThanOrEqual(TOPE_DE_AVISOS);
    expect(new Set(avisos.map((a) => a.id)).size).toBe(avisos.length);
    const horas = avisos.map((a) => Date.parse(a.cuando));
    expect([...horas].sort((a, b) => b - a)).toEqual(horas);
    for (const a of avisos) expect(a.id).toMatch(/^[a-z0-9]{2,24}$/);
  });

  it("ninguna frase lleva rayas", () => {
    const avisos = componerAvisos(
      fuentes({
        mensajes: [{ id: "1", body: "Hola", created_at: "2026-12-23T12:00:00Z", read_at: null, assignment_id: SESION }],
        nuevas: [{ id: "2", scheduled_date: "2026-12-26", created_at: "2026-12-23T09:00:00Z" }],
        insignias: [{ id: "3", titulo: "Mes récord", ganada_en: "2026-12-21T07:00:00Z" }],
        carreras: [{ id: "4", name: "Media de Logroño", event_date: "2026-12-30" }],
      }),
      AHORA,
    );
    expect(avisos).toHaveLength(4);
    for (const a of avisos) expect(`${a.titulo} ${a.accion}`).not.toMatch(/[–—]/);
  });
});

describe("agrupar", () => {
  it("reparte en Hoy, Esta semana y Antes, con la hora de cada uno", () => {
    const avisos = componerAvisos(
      fuentes({
        mensajes: [
          { id: "1", body: "Hoy", created_at: "2026-12-23T08:05:00Z", read_at: null, assignment_id: "s1" },
          { id: "2", body: "Ayer", created_at: "2026-12-22T08:05:00Z", read_at: null, assignment_id: "s2" },
          { id: "3", body: "Sábado", created_at: "2026-12-19T08:05:00Z", read_at: null, assignment_id: "s3" },
          { id: "4", body: "Hace nueve días", created_at: "2026-12-14T08:05:00Z", read_at: null, assignment_id: "s4" },
        ],
      }),
      AHORA,
    );
    const grupos = agrupar(avisos, AHORA);
    expect(grupos.map((g) => [g.titulo, g.avisos.map((a) => a.hora)])).toEqual([
      ["Hoy", ["9:05"]],
      ["Esta semana", ["ayer", "sáb"]],
      ["Antes", ["14 dic"]],
    ]);
    expect(grupos[0].avisos[0].horaDicha).toBe("hoy a las 9:05");
    expect(grupos[1].avisos[1].horaDicha).toBe("el sábado");
    expect(grupos[2].avisos[0].horaDicha).toBe("el 14 de diciembre");
  });

  it("sin avisos no hay grupos", () => {
    expect(agrupar([], AHORA)).toEqual([]);
  });
});
