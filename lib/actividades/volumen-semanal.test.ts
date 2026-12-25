import { describe, expect, it } from "vitest";

import { horasYMinutos, lunesDe, primerLunes, volumenSemanal } from "./volumen-semanal";

const a = (dia: string, sport: string, min: number, km = 0) => ({
  sport_type: sport,
  start_date_local: `${dia}T08:00:00`,
  moving_time_s: min * 60,
  distance_m: km * 1000,
});

describe("volumenSemanal", () => {
  // El 23-dic-2026 es miércoles: su semana empieza el lunes 21.
  const hoy = "2026-12-23";

  it("las semanas van de lunes a domingo y la última es la de hoy", () => {
    expect(lunesDe("2026-12-23")).toBe("2026-12-21");
    expect(lunesDe("2026-12-27")).toBe("2026-12-21");
    expect(lunesDe("2026-12-21T06:30:00")).toBe("2026-12-21");
    expect(primerLunes(hoy)).toBe("2026-10-05");
    const v = volumenSemanal([], hoy);
    expect(v.semanas).toHaveLength(12);
    expect(v.semanas[0].lunes).toBe("2026-10-05");
    expect(v.semanas.at(-1)!.lunes).toBe("2026-12-21");
    expect(v.media).toBeNull();
    expect(v.estaSemana).toEqual([]);
  });

  it("suma por deporte, deja fuera lo anterior a las 12 semanas y lo sin duración", () => {
    const v = volumenSemanal(
      [
        a("2026-12-21", "Run", 60, 12),
        a("2026-12-22", "Ride", 120, 60),
        a("2026-12-22", "Swim", 45, 2.5),
        a("2026-12-23", "Run", 30, 6),
        a("2026-12-23", "WeightTraining", 40),
        a("2026-12-14", "Ride", 180, 90),
        a("2026-10-04", "Run", 600, 100), // el domingo de antes: fuera
        { sport_type: "Run", start_date_local: "2026-12-22T10:00:00", moving_time_s: null, distance_m: 5000 },
      ],
      hoy,
    );
    const esta = v.semanas.at(-1)!;
    expect(esta.segundos).toEqual({ ciclismo: 7200, natacion: 2700, carrera: 5400, otros: 2400 });
    expect(esta.total).toBe(17_700);
    expect(v.semanas.at(-2)!.total).toBe(10_800);
    expect(v.semanas[0].total).toBe(0);
    // Esta semana, en el orden de la pila y con sus sesiones y metros.
    expect(v.estaSemana.map((d) => [d.deporte, d.sesiones, d.metros])).toEqual([
      ["ciclismo", 1, 60_000],
      ["natacion", 1, 2500],
      ["carrera", 2, 18_000],
      ["otros", 1, 0],
    ]);
  });

  it("la media es la de las semanas anteriores desde la primera con algo, sin la actual", () => {
    const v = volumenSemanal([a("2026-12-01", "Run", 120), a("2026-12-08", "Run", 60), a("2026-12-22", "Run", 600)], hoy);
    // Semanas del 30-nov (2 h), 7-dic (1 h) y 14-dic (0): tres semanas, media de 1 h.
    expect(v.semanasDeLaMedia).toBe(3);
    expect(v.media).toBe(3600);
  });

  it("quien empieza esta semana no tiene media todavía", () => {
    expect(volumenSemanal([a("2026-12-22", "Run", 50)], hoy).media).toBeNull();
  });
});

describe("horasYMinutos", () => {
  it("horas con sus minutos a dos cifras, y minutos solos por debajo de la hora", () => {
    expect(horasYMinutos(12 * 3600 + 24 * 60)).toBe("12 h 24");
    expect(horasYMinutos(9 * 3600 + 5 * 60)).toBe("9 h 05");
    expect(horasYMinutos(45 * 60)).toBe("45 min");
    expect(horasYMinutos(0)).toBe("0 min");
    expect(horasYMinutos(3599)).toBe("1 h 00");
  });
});
