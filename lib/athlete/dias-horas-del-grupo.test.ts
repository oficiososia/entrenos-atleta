import { describe, expect, it } from "vitest";

import { hayQuePedirleDiasYHoras, leerPertenenciaAGrupo, mandaElGrupo } from "./dias-horas-del-grupo";

describe("mandaElGrupo", () => {
  it("en un grupo y sin excepción: manda el grupo", () => {
    expect(mandaElGrupo({ grupo: "Adarraga", diasHorasPropios: false })).toBe(true);
  });
  it("con días y horas propios, o sin grupo: son suyos", () => {
    expect(mandaElGrupo({ grupo: "Adarraga", diasHorasPropios: true })).toBe(false);
    expect(mandaElGrupo({ grupo: null, diasHorasPropios: false })).toBe(false);
    expect(mandaElGrupo(null)).toBe(false);
  });
});

describe("hayQuePedirleDiasYHoras", () => {
  it("al de grupo NO se le piden, le falten o no", () => {
    expect(hayQuePedirleDiasYHoras({ grupo: "Adarraga", diasHorasPropios: false }, null)).toBe(false);
  });
  it("sin grupo (o con excepción) y sin horas: sí", () => {
    expect(hayQuePedirleDiasYHoras({ grupo: null, diasHorasPropios: false }, null)).toBe(true);
    expect(hayQuePedirleDiasYHoras({ grupo: "Adarraga", diasHorasPropios: true }, 0)).toBe(true);
  });
  it("con horas puestas, no", () => {
    expect(hayQuePedirleDiasYHoras({ grupo: null, diasHorasPropios: false }, 8)).toBe(false);
  });
  it("si no se pudo leer su grupo, no se le pide (fail-soft hacia no molestar)", () => {
    expect(hayQuePedirleDiasYHoras({ grupo: null, diasHorasPropios: false, desconocida: true }, null)).toBe(false);
  });
});

function cliente(r: { data: unknown; error: unknown }) {
  return {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => r }) }) }),
  } as never;
}

describe("leerPertenenciaAGrupo", () => {
  it("lee su grupo y la excepción", async () => {
    expect(
      await leerPertenenciaAGrupo(cliente({ data: { dias_horas_propios: true, athlete_groups: { name: "Adarraga" } }, error: null }), "a"),
    ).toEqual({ grupo: "Adarraga", diasHorasPropios: true });
  });
  it("sin fila: sin grupo; con error: desconocida", async () => {
    expect(await leerPertenenciaAGrupo(cliente({ data: null, error: null }), "a")).toEqual({ grupo: null, diasHorasPropios: false });
    expect((await leerPertenenciaAGrupo(cliente({ data: null, error: { message: "x" } }), "a")).desconocida).toBe(true);
  });
});
