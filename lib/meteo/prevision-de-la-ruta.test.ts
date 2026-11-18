import { describe, expect, it } from "vitest";

import type { PuntoDeRuta } from "@/lib/rutas/gpx";

import { leerPrevisionDeLaRuta } from "./prevision-de-la-ruta";

const GRADO = 111_195;
/** 20 km al norte: una rejilla de 5 puntos. */
const RUTA: PuntoDeRuta[] = Array.from({ length: 21 }, (_, i) => ({ lat: 40 + (i * 1000) / GRADO, lon: -3.7, ele: 600 }));

/** El JSON de Open-Meteo de un sitio: 8 días por horas en UTC desde el día anterior a `hoy`. */
function sitio() {
  const t0 = Date.parse("2026-11-19T00:00:00Z");
  const n = 24 * 8;
  const k = (v: number) => Array.from({ length: n }, () => v);
  return {
    hourly: {
      time: Array.from({ length: n }, (_, i) => new Date(t0 + i * 3_600_000).toISOString().slice(0, 16)),
      temperature_2m: k(10),
      relative_humidity_2m: k(70),
      dew_point_2m: k(5),
      wind_speed_10m: k(10),
      wind_direction_10m: k(270),
      wind_gusts_10m: k(20),
      surface_pressure: k(940),
      precipitation: k(0),
      precipitation_probability: k(0),
      weather_code: k(1),
      is_day: k(1),
    },
  };
}

describe("leerPrevisionDeLaRuta", () => {
  it("UNA petición con todos los puntos de la rejilla, recortada a las horas de una salida de ese día", async () => {
    const urls: string[] = [];
    const f = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(Array.from({ length: 5 }, sitio)));
    }) as unknown as typeof fetch;
    const r = await leerPrevisionDeLaRuta(RUTA, "2026-11-21", "2026-11-20", f);
    expect(urls).toHaveLength(1);
    expect(new URL(urls[0]).searchParams.get("latitude")!.split(",")).toHaveLength(5);
    if (!r.ok) throw new Error(r.error);
    expect(r.prevision.rejilla).toHaveLength(5);
    // De las 4:00 del 21 (3:00 UTC) a las 14:00 del 22 (13:00 UTC): 34 horas.
    expect(r.prevision.franjas[0]).toHaveLength(34);
    expect(r.prevision.franjas[0][0].inicioUtc).toBe("2026-11-21T03:00:00.000Z");
  });

  it("fuera de los días de la previsión no se pide nada", async () => {
    let llamadas = 0;
    const f = (async () => {
      llamadas++;
      return new Response("[]");
    }) as unknown as typeof fetch;
    const r = await leerPrevisionDeLaRuta(RUTA, "2026-12-20", "2026-11-20", f);
    expect(r.ok).toBe(false);
    expect(llamadas).toBe(0);
  });

  it("si el servicio falla, se dice", async () => {
    const f = (async () => new Response("no", { status: 503 })) as unknown as typeof fetch;
    const r = await leerPrevisionDeLaRuta(RUTA, "2026-11-21", "2026-11-20", f);
    expect(r).toEqual({ ok: false, error: "El servicio meteorológico ha respondido 503." });
  });
});
