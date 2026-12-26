import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { after, posicionDelTiempo } = vi.hoisted(() => ({ after: vi.fn(), posicionDelTiempo: vi.fn() }));
vi.mock("next/server", () => ({ after }));
vi.mock("@/lib/meteo/posicion-del-tiempo", () => ({ posicionDelTiempo }));


import { EsqueletoDelTiempo } from "./esqueletos";
import { TiempoSinConexion } from "./tiempo-de-hoy-vista";

/**
 * El tiempo de «Hoy» con el proveedor rápido, lento y mudo: la pantalla no
 * espera más que su presupuesto, y lo que llega tarde se queda en la caché.
 */

const FECHA = "2026-12-26";
const AHORA = new Date("2026-12-26T09:00:00Z");

/** Lo que contesta Open-Meteo: ocho días de horas en UTC desde la víspera. */
function prevision() {
  const n = 8 * 24;
  const k = (v: number) => Array.from({ length: n }, () => v);
  return {
    hourly: {
      time: Array.from({ length: n }, (_, i) => new Date(Date.parse("2026-12-25T00:00Z") + i * 3_600_000).toISOString().slice(0, 16)),
      temperature_2m: k(9),
      relative_humidity_2m: k(70),
      dew_point_2m: k(4),
      wind_speed_10m: k(10),
      wind_direction_10m: k(270),
      wind_gusts_10m: k(20),
      surface_pressure: k(940),
      precipitation: k(0),
      precipitation_probability: k(0),
      weather_code: k(3),
      is_day: k(1),
    },
  };
}

/** El proveedor contesta a los `ms`; `null` = nunca. */
function proveedor(ms: number | null) {
  const f = vi.fn(
    () => new Promise<Response>((resolver) => void (ms != null && setTimeout(() => resolver(Response.json(prevision())), ms))),
  );
  vi.stubGlobal("fetch", f);
  return f;
}

/** Pinta «Hoy» y dice qué sale y a los cuántos ms. */
async function pintar() {
  const t0 = Date.now();
  let salida: { elemento: React.ReactElement; ms: number } | null = null;
  void modulo.TiempoDeHoyServidor({ fecha: FECHA, sesiones: Promise.resolve([]) }).then((elemento) => {
    salida = { elemento, ms: Date.now() - t0 };
  });
  await vi.advanceTimersByTimeAsync(modulo.PRESUPUESTO_DEL_TIEMPO_MS + 1);
  return salida as { elemento: React.ReactElement; ms: number } | null;
}

/** Recién arrancado en cada caso: la memoria de lo que tardó vive en el módulo. */
let modulo: typeof import("./tiempo-de-hoy-servidor");
/** Lo que acaba tras responder (`after`). */
const trasResponder = async (ms: number) => {
  const pendientes = after.mock.calls.map(([f]) => f() as Promise<void>);
  await vi.advanceTimersByTimeAsync(ms);
  await Promise.all(pendientes);
};

/** `SinTiempo` es quien elige el hueco: lo que pinta es `TiempoSinConexion`. */
const esSinTiempo = (e: React.ReactElement) => {
  const dentro = (e.type as (p: unknown) => React.ReactElement)(e.props);
  return (dentro.type as { name: string }).name === TiempoSinConexion.name && (dentro.props as { fecha: string }).fecha === FECHA;
};

beforeEach(async () => {
  vi.resetModules();
  modulo = await import("./tiempo-de-hoy-servidor");
  vi.useFakeTimers({ now: AHORA });
  after.mockReset();
  posicionDelTiempo.mockReset().mockResolvedValue({ lat: 40.55, lon: -3.64, nombre: "Alcobendas" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("TiempoDeHoyServidor", () => {
  it("proveedor rápido: el tiempo, en cuanto llega, y nada pendiente", async () => {
    proveedor(120);
    const r = await pintar();
    expect((r!.elemento.props as { vista?: unknown }).vista).toBeTruthy();
    expect(r!.ms).toBe(120);
    expect(after).not.toHaveBeenCalled();
  });

  it("proveedor lento: a los 2 s, sin tiempo; la lectura acaba después, sin pedirla otra vez, y la siguiente espera entera", async () => {
    const f = proveedor(5_000);
    const r = await pintar();
    expect(esSinTiempo(r!.elemento)).toBe(true);
    expect(r!.ms).toBe(modulo.PRESUPUESTO_DEL_TIEMPO_MS);
    await trasResponder(3_000);
    expect(f).toHaveBeenCalledOnce();

    // Contestó: ya no se le tiene por lento.
    proveedor(1_500);
    expect((await pintar())!.ms).toBe(1_500);
  });

  it("proveedor mudo: 2 s la primera vez y 0,3 s la siguiente, no 10 y 10; pasado un rato vuelve a esperarlo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    proveedor(null);
    const r = await pintar();
    expect(esSinTiempo(r!.elemento)).toBe(true);
    expect(r!.ms).toBe(modulo.PRESUPUESTO_DEL_TIEMPO_MS);
    expect((await pintar())!.ms).toBe(modulo.PRESUPUESTO_TRAS_FALLAR_MS);
    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect((await pintar())!.ms).toBe(modulo.PRESUPUESTO_DEL_TIEMPO_MS);
  });

  it("recuperado tras un plazo agotado, el tiempo sale en la siguiente visita", async () => {
    proveedor(null);
    await pintar();
    proveedor(120);
    const r = await pintar();
    expect((r!.elemento.props as { vista?: unknown }).vista).toBeTruthy();
    expect(r!.ms).toBe(120);
  });

  it("un fallo del proveedor sale al momento, sin agotar el plazo ni dejar nada pendiente", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    const r = await pintar();
    expect(esSinTiempo(r!.elemento)).toBe(true);
    expect(r!.ms).toBe(0);
    expect(after).not.toHaveBeenCalled();
  });

  it("sin sitio guardado, la invitación de siempre y ninguna petición", async () => {
    posicionDelTiempo.mockResolvedValue(null);
    const f = proveedor(120);
    expect((await pintar())!.elemento.props).toEqual({});
    expect(f).not.toHaveBeenCalled();
  });
});

describe("al rendirse, el mismo hueco que el esqueleto", () => {
  it("el aviso reserva la forma exacta del esqueleto, sin hacerse pasar por él", () => {
    const esqueleto = renderToStaticMarkup(<EsqueletoDelTiempo />);
    const aviso = renderToStaticMarkup(<TiempoSinConexion fecha={FECHA} hueco={<EsqueletoDelTiempo soloHueco />} />);
    const dentro = (html: string) => html.slice(html.indexOf(">") + 1, html.lastIndexOf("</div>"));
    expect(aviso).toContain(dentro(esqueleto));
    expect(aviso).toContain("Ahora no se puede leer el tiempo");
    expect(aviso).not.toContain("data-esqueleto-tiempo");
    expect(aviso).toContain("data-aviso-tiempo");
  });

  it("mientras se hidrata, la copia del dispositivo sigue delante del aviso", () => {
    const css = readFileSync(join(process.cwd(), "components/hoy/pantalla.module.css"), "utf8");
    expect(css).toMatch(/data-con-copia\] \.capaReal:has\([^{]*data-aviso-tiempo/);
    expect(css).toMatch(/:not\(:has\(\.capaReal[^{]*data-aviso-tiempo[^{]*\.capaCopia/);
  });
});
