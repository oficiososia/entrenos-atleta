import { describe, expect, it } from "vitest";

import { actividadesSinContar, mediaDeLasAnteriores, tramoDeLaVentana, type SesionConActividades } from "./lo-hecho";

const act = (id: string, start_date_local: string, moving_time_s: number | null = 3600) => ({ id, start_date_local, moving_time_s });
const sesion = (scheduled_date: string, ids: string[], status = "completed"): SesionConActividades => ({
  scheduled_date,
  status,
  actividades_emparejadas: ids.map((id) => ({ activity: { id } })),
});

const HOY = "2026-12-27";

describe("actividadesSinContar", () => {
  it("sin sesión, salen todas las del día, por hora", () => {
    const as = [act("b", `${HOY}T18:00:00`), act("a", `${HOY}T07:20:00`), act("z", "2026-12-26T09:00:00")];
    expect(actividadesSinContar(HOY, as, []).map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("la que enseña una sesión no sale otra vez; la segunda parte, sí", () => {
    const as = [act("calentar", `${HOY}T07:00:00`), act("series", `${HOY}T07:30:00`)];
    expect(actividadesSinContar(HOY, as, [sesion(HOY, ["calentar", "series"])]).map((a) => a.id)).toEqual(["series"]);
  });

  it("una sesión pendiente no se lleva la actividad de otro deporte", () => {
    const as = [act("nado", `${HOY}T07:20:00`)];
    expect(actividadesSinContar(HOY, as, [sesion(HOY, [], "planned")])).toHaveLength(1);
  });

  it("la de una sesión omitida y la de una de otro día hecha hoy también se hicieron", () => {
    const as = [act("omitida", `${HOY}T07:20:00`), act("de-ayer", `${HOY}T09:00:00`)];
    const sesiones = [sesion(HOY, ["omitida"], "skipped"), sesion("2026-12-26", ["de-ayer"])];
    expect(actividadesSinContar(HOY, as, sesiones).map((a) => a.id)).toEqual(["omitida", "de-ayer"]);
  });

  it("el día lo pone el reloj del atleta: 23:59 es de ayer y 00:03, de hoy", () => {
    const as = [act("anoche", "2026-12-26T23:59:00"), act("madrugada", `${HOY}T00:03:00`)];
    expect(actividadesSinContar(HOY, as, []).map((a) => a.id)).toEqual(["madrugada"]);
  });
});

describe("tramoDeLaVentana", () => {
  const juzgar = { desde: "2026-12-14", hasta: HOY, llegaHastaHoy: true };

  it("con una actividad antes del primer día que se juzga, basta la ventana", () => {
    expect(tramoDeLaVentana([act("a", "2026-12-01T08:00:00"), act("b", "2026-12-20T08:00:00")], juzgar)).toEqual({
      primera: "2026-12-01",
      ultima: "2026-12-20",
    });
  });

  it("si la primera cae después, puede haber otra más antigua: hay que preguntar", () => {
    expect(tramoDeLaVentana([act("b", "2026-12-20T08:00:00")], juzgar)).toBe("no-se-sabe");
  });

  it("vacía hasta hoy es no tener datos; vacía en el pasado no dice nada", () => {
    expect(tramoDeLaVentana([], juzgar)).toBeNull();
    expect(tramoDeLaVentana([], { ...juzgar, llegaHastaHoy: false })).toBe("no-se-sabe");
  });

  it("en una semana pasada hace falta una actividad después del último día", () => {
    const pasada = { desde: "2026-12-07", hasta: "2026-12-13", llegaHastaHoy: false };
    const antes = act("a", "2026-11-20T08:00:00");
    expect(tramoDeLaVentana([antes, act("b", "2026-12-10T08:00:00")], pasada)).toBe("no-se-sabe");
    expect(tramoDeLaVentana([antes, act("b", "2026-12-14T08:00:00")], pasada)).toEqual({ primera: "2026-11-20", ultima: "2026-12-14" });
  });
});

describe("mediaDeLasAnteriores", () => {
  // Lunes 21-dic; las cuatro anteriores empiezan el 23-nov.
  const LUNES = "2026-12-21";

  it("en curso, cada semana se cuenta hasta el mismo día", () => {
    const as = [
      act("m1", "2026-12-15T08:00:00", 3600), // martes
      act("s1", "2026-12-19T08:00:00", 7200), // sábado: un martes no cuenta
      act("m2", "2026-12-08T08:00:00", 1800), // martes
    ];
    expect(mediaDeLasAnteriores(as, LUNES, "2026-12-22")).toEqual({ segundos: 2700, semanas: 2, hastaElMismoDia: true });
  });

  it("acabada (o en domingo), la semana entera", () => {
    const as = [act("m1", "2026-12-15T08:00:00", 3600), act("s1", "2026-12-19T08:00:00", 7200), act("m2", "2026-12-08T08:00:00", 1800)];
    expect(mediaDeLasAnteriores(as, LUNES, "2026-12-27")).toEqual({ segundos: 6300, semanas: 2, hastaElMismoDia: false });
  });

  it("una semana sin nada no baja la media, y con una sola no hay media", () => {
    expect(mediaDeLasAnteriores([act("a", "2026-12-15T08:00:00")], LUNES, HOY)).toBeNull();
    expect(mediaDeLasAnteriores([], LUNES, HOY)).toBeNull();
  });

  it("no mira más allá de cuatro semanas", () => {
    const as = [act("a", "2026-12-15T08:00:00"), act("vieja", "2026-11-22T08:00:00")];
    expect(mediaDeLasAnteriores(as, LUNES, HOY)).toBeNull();
  });
});
