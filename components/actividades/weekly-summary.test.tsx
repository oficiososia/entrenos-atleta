import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { WeeklySummary, type ActivityForSummary } from "./weekly-summary";

/**
 * «Esta semana» empieza el lunes de MADRID: con la fecha del servidor (UTC), el
 * lunes a las 00:30 la pantalla seguía en la semana anterior (26-dic-2026).
 */
const actividad = (dia: string, metros: number): ActivityForSummary => ({
  start_date_local: `${dia}T00:05:00+00:00`,
  sport_type: "Run",
  distance_m: metros,
  moving_time_s: 1_800,
  total_elevation_gain: 0,
});

const texto = (activities: ActivityForSummary[]) =>
  renderToStaticMarkup(<WeeklySummary activities={activities} />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

beforeEach(() => {
  vi.stubEnv("TZ", "UTC"); // como en producción
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("WeeklySummary: qué semana es «esta»", () => {
  it.each([
    ["lunes 00:30 en invierno", "2026-12-27T23:30:00Z", "2026-12-28", "2026-12-27", "28 dic – 3 ene"],
    ["lunes 00:30 en verano", "2026-07-19T22:30:00Z", "2026-07-20", "2026-07-19", "20 jul – 26 jul"],
    ["lunes 01:30 en verano", "2026-07-19T23:30:00Z", "2026-07-20", "2026-07-19", "20 jul – 26 jul"],
    ["lunes a mediodía", "2026-07-20T10:00:00Z", "2026-07-20", "2026-07-19", "20 jul – 26 jul"],
    ["domingo 23:30 en verano, aún la de antes", "2026-07-19T21:30:00Z", "2026-07-19", "2026-07-20", "13 jul – 19 jul"],
  ])("%s", (_hora, instante, dentro, fuera, rango) => {
    vi.useFakeTimers({ now: new Date(instante) });
    expect(new Date().getTimezoneOffset()).toBe(0);
    const t = texto([actividad(dentro, 7_000), actividad(fuera, 9_000)]);
    expect(t).toContain(rango);
    expect(t).toMatch(/\b7(,0)? km/);
    expect(t).not.toMatch(/\b9(,0)? km/);
  });
});
