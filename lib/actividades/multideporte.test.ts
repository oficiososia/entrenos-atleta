import { describe, expect, it } from "vitest";

import { multideportesDe, nombreDeMultideporte } from "./multideporte";

const a = (id: string, sport_type: string, hora: string, elapsed_time_s: number, x = {}) => ({
  id,
  sport_type,
  start_date_local: `2026-12-13T${hora}`,
  moving_time_s: elapsed_time_s,
  elapsed_time_s,
  ...x,
});
const nado = a("n", "OpenWaterSwim", "10:00:00", 300);
const bici = a("b", "Ride", "10:06:35", 720);
const carrera = a("c", "Run", "10:19:35+00:00", 480);

describe("multideportesDe", () => {
  it("un triatlón, venga en el orden que venga, con sus dos transiciones y su total", () => {
    const [g, ...mas] = multideportesDe([carrera, nado, bici]);
    expect(mas).toEqual([]);
    expect(g.nombre).toBe("Triatlón");
    expect(g.tramos.map((t) => t.id)).toEqual(["n", "b", "c"]);
    expect(g.transiciones).toEqual([95, 60]);
    expect(g.total_s).toBe(1655);
  });

  it("dos salidas del día separadas no son un multideporte, ni dos seguidas del mismo deporte", () => {
    expect(multideportesDe([nado, a("t", "Run", "18:00:00", 1800)])).toEqual([]);
    expect(multideportesDe([a("1", "Run", "10:00:00", 600), a("2", "Run", "10:11:00", 600)])).toEqual([]);
  });

  it("ni con fuerza, ni con lo que no tiene hora, ni dos que se pisan", () => {
    expect(multideportesDe([a("f", "WeightTraining", "10:00:00", 600), a("2", "Run", "10:11:00", 600)])).toEqual([]);
    expect(multideportesDe([{ ...nado, sin_hora: true }, bici])).toEqual([]);
    expect(multideportesDe([a("1", "Ride", "10:00:00", 3600), a("2", "Run", "10:30:00", 600)])).toEqual([]);
  });

  it("dos multideportes en días distintos, cada uno el suyo", () => {
    const otro = [nado, bici].map((x) => ({ ...x, start_date_local: x.start_date_local.replace("-13T", "-20T") }));
    expect(multideportesDe([...otro, nado, bici, carrera]).map((g) => g.nombre)).toEqual(["Triatlón", "Natación y bici"]);
  });

  it("los nombres", () => {
    expect(nombreDeMultideporte(["carrera", "ciclismo", "carrera"])).toBe("Duatlón");
    expect(nombreDeMultideporte(["ciclismo", "carrera"])).toBe("Bici y carrera");
  });
});
