import { describe, expect, it } from "vitest";

import { novedadesDeLaCampana, sueloDeLaCampana } from "./campana";
import { componerAvisos, SIN_FUENTES, type Fuentes } from "./componer";
import { conLeido, conTodoLeido, estaLeido, NADA_LEIDO, type Leidos } from "./leidos";
import { aNovedad } from "./modelo";

/** Miércoles 23 de diciembre de 2026, 19:30 en Madrid. */
const AHORA = new Date("2026-12-23T18:30:00Z");
const ms = (iso: string) => Date.parse(iso);

// El id corto de un aviso sale del principio del uuid de su fila: que cada uno empiece distinto.
const uuid = (n: number) => `${String(n).padStart(8, "a")}-0000-4000-8000-000000000000`;
const sesion = (n: number, alta: string, dia = "2026-12-28") => ({ id: uuid(n), scheduled_date: dia, created_at: alta });

/** Lo que hay de verdad: comentarios, tandas de sesiones de tres días, insignias y una carrera cerca. */
const TODO: Fuentes = {
  ...SIN_FUENTES,
  entrenador: "Borja",
  mensajes: [
    { id: uuid(101), body: "Buen ritmo", created_at: "2026-12-23T16:00:00Z", read_at: null, assignment_id: uuid(1) },
    { id: uuid(102), body: "Ojo al final", created_at: "2026-12-20T10:00:00Z", read_at: "2026-12-20T12:00:00Z", assignment_id: uuid(2) },
  ],
  nuevas: [
    // Una tanda del martes 22 puesta en dos ratos: tres por la mañana, dos por la tarde.
    sesion(11, "2026-12-22T08:00:00Z"),
    sesion(12, "2026-12-22T08:01:00Z"),
    sesion(13, "2026-12-22T08:02:00Z"),
    sesion(14, "2026-12-22T16:00:00Z"),
    sesion(15, "2026-12-22T16:01:00Z"),
    // Una suelta del miércoles y otra de hace una semana.
    sesion(16, "2026-12-23T13:12:00Z", "2026-12-24"),
    sesion(17, "2026-12-16T09:00:00Z", "2026-12-26"),
  ],
  insignias: [
    { id: uuid(201), titulo: "8 semanas seguidas", ganada_en: "2026-12-19T07:00:00Z" },
    { id: uuid(202), titulo: "Madrugador", ganada_en: "2026-12-23T07:00:00Z" },
  ],
  carreras: [{ id: uuid(301), name: "Triatlón de Logroño", event_date: "2026-12-29" }],
};

/** Lo que devolvería la base con el suelo de la campana: lo de después, y las carreras (que no se leen). */
function conSuelo(f: Fuentes, l: Leidos, conComentarios = true): Fuentes {
  const suelo = sueloDeLaCampana(l, AHORA);
  return {
    ...f,
    entrenador: SIN_FUENTES.entrenador,
    sesiones: [],
    mensajes: conComentarios ? f.mensajes.filter((m) => ms(m.created_at) >= suelo) : [],
    nuevas: f.nuevas.filter((s) => ms(s.created_at) >= suelo),
    insignias: f.insignias.filter((i) => ms(i.ganada_en) >= suelo),
  };
}

const sinLeerEnLaLista = (l: Leidos) =>
  componerAvisos(TODO, AHORA)
    .map(aNovedad)
    .filter((n) => !estaLeido(n, l))
    .map((n) => n.id)
    .sort();

const sinLeerEnLaCampana = (l: Leidos, conComentarios = true) =>
  novedadesDeLaCampana(conSuelo(TODO, l, conComentarios), AHORA, l)
    .filter((n) => !estaLeido(n, l))
    .map((n) => n.id)
    .sort();

describe("el suelo de la campana", () => {
  it("sin nada leído en el dispositivo, es la ventana de 14 días", () => {
    expect(sueloDeLaCampana(NADA_LEIDO, AHORA)).toBe(ms("2026-12-09T18:30:00Z"));
  });

  it("con «todo leído», un día antes de ese instante: lo anterior ya no se pregunta", () => {
    const l: Leidos = { hasta: ms("2026-12-23T12:00:00Z"), ids: [] };
    expect(sueloDeLaCampana(l, AHORA)).toBe(ms("2026-12-22T12:00:00Z"));
  });
});

describe("la campana dice lo mismo que la lista", () => {
  const instantes = [
    "2026-12-01T00:00:00Z",
    "2026-12-16T12:00:00Z",
    "2026-12-19T07:00:00Z",
    "2026-12-22T07:59:00Z",
    // En mitad de la tanda del martes: la mitad de sus sesiones son de antes.
    "2026-12-22T12:00:00Z",
    "2026-12-22T16:00:30Z",
    "2026-12-22T23:30:00Z",
    "2026-12-23T07:00:00Z",
    "2026-12-23T13:12:00Z",
    "2026-12-23T16:00:00Z",
    "2026-12-23T18:30:00Z",
  ];

  it("sin nada leído", () => {
    expect(sinLeerEnLaCampana(NADA_LEIDO)).toEqual(sinLeerEnLaLista(NADA_LEIDO));
    expect(sinLeerEnLaLista(NADA_LEIDO).length).toBeGreaterThan(3);
  });

  it.each(instantes)("con «todo leído» hasta %s", (hasta) => {
    const l: Leidos = { hasta: ms(hasta), ids: [] };
    expect(sinLeerEnLaCampana(l)).toEqual(sinLeerEnLaLista(l));
  });

  it.each(instantes)("y tocando después, uno a uno, cada aviso de la lista (hasta %s)", (hasta) => {
    let l: Leidos = { hasta: ms(hasta), ids: [] };
    for (const id of sinLeerEnLaLista(l)) {
      l = conLeido(l, id);
      expect(sinLeerEnLaCampana(l)).toEqual(sinLeerEnLaLista(l));
    }
    expect(sinLeerEnLaCampana(l)).toEqual([]);
  });

  it("una tanda a medio leer trae su id de la lista: la tocas allí y el punto se apaga", () => {
    // «Leer todo» a mediodía del martes; por la tarde llegan dos sesiones más a la misma tanda.
    const l: Leidos = { hasta: ms("2026-12-22T12:00:00Z"), ids: [] };
    const tanda = componerAvisos(TODO, AHORA).find((a) => a.titulo === "Tienes 5 sesiones nuevas en tu plan");
    expect(tanda).toBeDefined();
    expect(sinLeerEnLaCampana(l)).toContain(tanda!.id);
    expect(sinLeerEnLaCampana(conLeido(l, tanda!.id))).not.toContain(tanda!.id);
  });

  it("«Leer todo» apaga el punto sin leer nada más", () => {
    const l = conTodoLeido(NADA_LEIDO, componerAvisos(TODO, AHORA).map(aNovedad), AHORA.getTime());
    expect(sinLeerEnLaCampana(l)).toEqual([]);
    expect(sinLeerEnLaLista(l)).toEqual([]);
  });

  it("si el chat no tiene nada sin leer, no hace falta mirar los comentarios: están leídos donde viven", () => {
    const leidoEnElChat: Fuentes = { ...TODO, mensajes: TODO.mensajes.map((m) => ({ ...m, read_at: m.read_at ?? "2026-12-23T17:00:00Z" })) };
    const lista = componerAvisos(leidoEnElChat, AHORA)
      .map(aNovedad)
      .filter((n) => !estaLeido(n, NADA_LEIDO))
      .map((n) => n.id)
      .sort();
    const campana = novedadesDeLaCampana(conSuelo(leidoEnElChat, NADA_LEIDO, false), AHORA, NADA_LEIDO)
      .filter((n) => !estaLeido(n, NADA_LEIDO))
      .map((n) => n.id)
      .sort();
    expect(campana).toEqual(lista);
  });

  it("nunca devuelve algo que el dispositivo ya dio por leído", () => {
    const l: Leidos = { hasta: ms("2026-12-23T07:00:00Z"), ids: [] };
    for (const n of novedadesDeLaCampana(conSuelo(TODO, l), AHORA, l)) expect(n.cuandoMs).toBeGreaterThan(l.hasta);
  });
});
