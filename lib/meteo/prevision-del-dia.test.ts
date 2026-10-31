import { describe, expect, it } from "vitest";

import { dentroDeLaPrevision, enMadrid, franjasDelDia, urlDelDia } from "./prevision-del-dia";

/** Un JSON de Open-Meteo en UTC desde `inicioUtc`, `n` horas; `prob(i)` y `mm(i)` por registro. */
function respuesta(inicioUtc: string, n: number, prob: (i: number) => number, mm: (i: number) => number = () => 0) {
  const t0 = Date.parse(inicioUtc);
  const time = Array.from({ length: n }, (_, i) => new Date(t0 + i * 3_600_000).toISOString().slice(0, 16));
  const k = (v: number) => Array.from({ length: n }, () => v);
  return {
    hourly: {
      time,
      temperature_2m: Array.from({ length: n }, (_, i) => i),
      relative_humidity_2m: k(70),
      dew_point_2m: k(5),
      wind_speed_10m: k(10),
      wind_direction_10m: k(270),
      wind_gusts_10m: k(20),
      surface_pressure: k(940),
      precipitation: Array.from({ length: n }, (_, i) => mm(i)),
      precipitation_probability: Array.from({ length: n }, (_, i) => prob(i)),
      weather_code: k(3),
      is_day: k(1),
    },
  };
}

describe("enMadrid", () => {
  it("convierte con el horario de invierno y de verano", () => {
    expect(enMadrid(new Date("2026-11-02T06:00:00Z"))).toEqual({ fecha: "2026-11-02", hora: 7 });
    expect(enMadrid(new Date("2026-08-02T06:00:00Z"))).toEqual({ fecha: "2026-08-02", hora: 8 });
    expect(enMadrid(new Date("2026-11-01T23:30:00Z"))).toEqual({ fecha: "2026-11-02", hora: 0 });
  });
});

describe("dentroDeLaPrevision", () => {
  it("hoy y los seis siguientes; ni ayer ni el séptimo", () => {
    expect(dentroDeLaPrevision("2026-10-31", "2026-10-31")).toBe(true);
    expect(dentroDeLaPrevision("2026-11-06", "2026-10-31")).toBe(true);
    expect(dentroDeLaPrevision("2026-11-07", "2026-10-31")).toBe(false);
    expect(dentroDeLaPrevision("2026-10-30", "2026-10-31")).toBe(false);
  });
});

describe("urlDelDia", () => {
  it("pide en UTC el día anterior y el propio, con la coordenada a 2 decimales", () => {
    const u = new URL(urlDelDia(40.54746, -3.64197, "2026-11-02", null));
    expect(u.host).toBe("api.open-meteo.com");
    expect(u.searchParams.get("latitude")).toBe("40.55");
    expect(u.searchParams.get("longitude")).toBe("-3.64");
    expect(u.searchParams.get("timezone")).toBe("UTC");
    expect(u.searchParams.get("start_date")).toBe("2026-11-01");
    expect(u.searchParams.get("end_date")).toBe("2026-11-02");
    expect(u.searchParams.get("hourly")).toContain("precipitation_probability");
  });

  it("con clave va al host de pago", () => {
    expect(new URL(urlDelDia(40, -3, "2026-11-02", "k")).host).toBe("customer-api.open-meteo.com");
  });
});

describe("franjasDelDia", () => {
  it("un día de invierno: 24 franjas de 0 a 23 en hora de Madrid", () => {
    const f = franjasDelDia(respuesta("2026-11-01T00:00Z", 48, () => 0), "2026-11-02", "x")!;
    expect(f).toHaveLength(24);
    expect(f[0]).toMatchObject({ horaLocal: 0, inicioUtc: "2026-11-01T23:00:00.000Z" });
    expect(f[23].horaLocal).toBe(23);
  });

  it("la lluvia de la franja «de h a h+1» sale del registro de h+1; la temperatura, del de h", () => {
    // Registro i = 2026-11-01T00:00Z + i h. La franja local de las 7 (06:00Z) es i=30.
    const json = respuesta("2026-11-01T00:00Z", 48, (i) => (i === 31 ? 80 : 0), (i) => (i === 31 ? 1.2 : 0));
    const f = franjasDelDia(json, "2026-11-02", "x")!;
    const siete = f.find((x) => x.horaLocal === 7)!;
    expect(siete.probLluviaPct).toBe(80);
    expect(siete.lluviaMm).toBe(1.2);
    expect(siete.temperaturaC).toBe(30);
    expect(f.find((x) => x.horaLocal === 8)!.probLluviaPct).toBe(0);
  });

  it("la última franja sin registro siguiente queda sin dato de lluvia, no en «seca»", () => {
    const f = franjasDelDia(respuesta("2026-11-01T00:00Z", 47, () => 0), "2026-11-02", "x")!;
    const ultima = f[f.length - 1];
    expect(ultima.probLluviaPct).toBeNull();
    expect(ultima.lluviaMm).toBeNull();
  });

  it("el último domingo de octubre tiene 25 franjas (las 2 dos veces)", () => {
    const f = franjasDelDia(respuesta("2026-10-24T00:00Z", 48, () => 0), "2026-10-25", "x")!;
    expect(f).toHaveLength(25);
    expect(f.map((x) => x.horaLocal).filter((h) => h === 2)).toHaveLength(2);
    expect(f[0].inicioUtc).toBe("2026-10-24T22:00:00.000Z");
  });

  it("forma inesperada → null (fallo, no «sin horas»)", () => {
    expect(franjasDelDia({}, "2026-11-02", "x")).toBeNull();
  });
});
