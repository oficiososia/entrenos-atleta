import { describe, expect, it } from "vitest";

import {
  dentroDeLaPrevision,
  enMadrid,
  franjasDelDia,
  luzDelDia,
  obtenerPrevisionDeLaSemana,
  obtenerFranjasDeVariosSitios,
  obtenerPrevisionDeVariosSitios,
  obtenerPrevisionDelDia,
  urlDeLaPrevision,
  urlDeVariosSitios,
} from "./prevision-del-dia";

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

describe("urlDeLaPrevision", () => {
  it("UNA petición: en UTC del día anterior a hoy al sexto siguiente, coordenada a 2 decimales", () => {
    const u = new URL(urlDeLaPrevision(40.54746, -3.64197, "2026-11-01", null));
    expect(u.host).toBe("api.open-meteo.com");
    expect(u.searchParams.get("latitude")).toBe("40.55");
    expect(u.searchParams.get("longitude")).toBe("-3.64");
    expect(u.searchParams.get("timezone")).toBe("UTC");
    expect(u.searchParams.get("start_date")).toBe("2026-10-31");
    expect(u.searchParams.get("end_date")).toBe("2026-11-07");
    expect(u.searchParams.get("hourly")).toContain("precipitation_probability");
  });

  it("con clave va al host de pago", () => {
    expect(new URL(urlDeLaPrevision(40, -3, "2026-11-02", "k")).host).toBe("customer-api.open-meteo.com");
  });
});

describe("obtenerPrevisionDeLaSemana / obtenerPrevisionDelDia", () => {
  // 2026-10-31T00:00Z + 8 días de registros: cubre del 1 al 7 de noviembre en Madrid.
  const json = () => respuesta("2026-10-31T00:00Z", 8 * 24, (i) => (i === 24 * 3 + 18 ? 70 : 0));
  const falsoFetch = (urls: string[]) =>
    (async (u: string) => {
      urls.push(u);
      return new Response(JSON.stringify(json()), { status: 200 });
    }) as unknown as typeof fetch;

  it("los siete días en UNA llamada, cada uno con sus franjas de Madrid", async () => {
    const urls: string[] = [];
    const r = await obtenerPrevisionDeLaSemana(40.55, -3.64, "2026-11-01", falsoFetch(urls));
    expect(urls).toHaveLength(1);
    if (!r.ok) throw new Error(r.error);
    expect(r.dias.map((d) => d.fecha)).toEqual([
      "2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07",
    ]);
    expect(r.dias.every((d) => d.franjas.length === 24)).toBe(true);
  });

  it("el día suelto pide la MISMA URL (la misma caché) y saca sus franjas", async () => {
    const semana: string[] = [];
    const dia: string[] = [];
    await obtenerPrevisionDeLaSemana(40.55, -3.64, "2026-11-01", falsoFetch(semana));
    const r = await obtenerPrevisionDelDia(40.55, -3.64, "2026-11-03", "2026-11-01", falsoFetch(dia));
    expect(dia).toEqual(semana);
    if (!r.ok) throw new Error(r.error);
    // Registro 3·24+18 = 3-nov 18:00Z = 19:00 en Madrid → la franja de las 18.
    expect(r.franjas.find((f) => f.horaLocal === 18)!.probLluviaPct).toBe(70);
  });

  it("un fallo de red es `ok: false`, no una semana seca", async () => {
    const roto = (async () => {
      throw new Error("red");
    }) as unknown as typeof fetch;
    expect((await obtenerPrevisionDeLaSemana(40.55, -3.64, "2026-11-01", roto)).ok).toBe(false);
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

describe("luzDelDia", () => {
  it("el amanecer y el atardecer del día de Madrid (forma real de Open-Meteo, en UTC)", () => {
    const json = {
      daily: {
        time: ["2026-11-01", "2026-11-02"],
        sunrise: ["2026-11-01T06:44", "2026-11-02T06:45"],
        sunset: ["2026-11-01T17:11", "2026-11-02T17:10"],
      },
    };
    expect(luzDelDia(json, "2026-11-02")).toEqual({
      amanecerUtc: "2026-11-02T06:45:00.000Z",
      atardecerUtc: "2026-11-02T17:10:00.000Z",
    });
    expect(luzDelDia(json, "2026-11-05")).toBeNull();
    expect(luzDelDia({}, "2026-11-02")).toBeNull();
  });
});

describe("franjasDelDia con posición", () => {
  it("cada franja lleva su WBGT; sin posición, no", () => {
    const json = respuesta("2026-11-01T00:00Z", 48, () => 0);
    const con = franjasDelDia(json, "2026-11-02", "x", { lat: 40.55, lon: -3.64 })!;
    expect(typeof con[12].wbgt?.c).toBe("number");
    const sin = franjasDelDia(json, "2026-11-02", "x")!;
    expect(sin[12].wbgt).toBeUndefined();
  });
});

describe("varios sitios en UNA llamada (la comparativa)", () => {
  it("la URL lleva las coordenadas separadas por comas, a 2 decimales; con uno es la de siempre", () => {
    const u = new URL(urlDeVariosSitios([{ lat: 40.5475, lon: -3.642 }, { lat: 40.7812, lon: -4.0103 }], "2026-11-01", null));
    expect(u.searchParams.get("latitude")).toBe("40.55,40.78");
    expect(u.searchParams.get("longitude")).toBe("-3.64,-4.01");
    expect(urlDeVariosSitios([{ lat: 40.55, lon: -3.64 }], "2026-11-01", null)).toBe(urlDeLaPrevision(40.55, -3.64, "2026-11-01", null));
  });

  it("una petición; la lista de respuestas, una por sitio y en su orden", async () => {
    const urls: string[] = [];
    const seca = respuesta("2026-10-31T00:00Z", 8 * 24, () => 0);
    const lluviosa = respuesta("2026-10-31T00:00Z", 8 * 24, () => 90, () => 2);
    const f = (async (u: string) => {
      urls.push(u);
      return new Response(JSON.stringify([seca, lluviosa]), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await obtenerPrevisionDeVariosSitios([{ lat: 40.55, lon: -3.64 }, { lat: 40.78, lon: -4.01 }], "2026-11-03", "2026-11-01", f);
    expect(urls).toHaveLength(1);
    if (!r.ok) throw new Error(r.error);
    expect(r.sitios).toHaveLength(2);
    expect(r.sitios[0].franjas[12].probLluviaPct).toBe(0);
    expect(r.sitios[1].franjas[12].probLluviaPct).toBe(90);
  });

  it("si la lista no casa con los sitios, es un fallo (no se reparte mal)", async () => {
    const f = (async () => new Response(JSON.stringify([respuesta("2026-10-31T00:00Z", 8 * 24, () => 0)]), { status: 200 })) as unknown as typeof fetch;
    const r = await obtenerPrevisionDeVariosSitios([{ lat: 40, lon: -3 }, { lat: 41, lon: -4 }], "2026-11-03", "2026-11-01", f);
    expect(r.ok).toBe(false);
  });
});

describe("varios sitios en varios días (el tiempo en una ruta)", () => {
  it("una petición; las franjas de los días pedidos, seguidas, y nada de los de fuera de la previsión", async () => {
    let llamadas = 0;
    const f = (async () => {
      llamadas++;
      return new Response(JSON.stringify([respuesta("2026-10-31T00:00Z", 8 * 24, () => 0), respuesta("2026-10-31T00:00Z", 8 * 24, () => 50)]), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await obtenerFranjasDeVariosSitios(
      [{ lat: 40, lon: -3 }, { lat: 41, lon: -4 }],
      ["2026-11-03", "2026-11-02", "2026-11-20"],
      "2026-11-01",
      f,
    );
    expect(llamadas).toBe(1);
    if (!r.ok) throw new Error(r.error);
    expect(r.sitios[0]).toHaveLength(48);
    expect(r.sitios[0][0].inicioUtc).toBe("2026-11-01T23:00:00.000Z");
    expect(r.sitios[1][30].probLluviaPct).toBe(50);
  });

  it("sin ningún día dentro de la previsión no se pide nada", async () => {
    const f = (async () => {
      throw new Error("no debería llamar");
    }) as unknown as typeof fetch;
    const r = await obtenerFranjasDeVariosSitios([{ lat: 40, lon: -3 }], ["2026-12-20"], "2026-11-01", f);
    expect(r).toEqual({ ok: true, sitios: [[]] });
  });
});
