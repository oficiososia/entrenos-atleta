import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * «Hoy» es el día de MADRID también en las cuentas de actividades: el servidor
 * va en UTC y, entre las 00:00 y la 01:00 (las 02:00 en verano), los totales, la
 * curva de potencia y los picos creían que seguía siendo ayer (26-dic-2026).
 *
 * La lectura de actividades se sustituye; las cuentas son las reales.
 */
const { leerActividades } = vi.hoisted(() => ({ leerActividades: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/actividades/leer", async (original) => ({
  ...(await original<typeof import("@/lib/actividades/leer")>()),
  leerActividades,
}));

import type { Actividad } from "@/lib/actividades/fusion";
import { getAthleteTotalsForAthlete, getMmpForAthlete, getPicosForAthlete, vaciarCacheDePicos } from "./cached-queries";

const bici = (id: string, dia: string): Actividad =>
  ({
    id,
    start_date_local: `${dia}T00:10:00+00:00`,
    sport_type: "Ride",
    distance_m: 10_000,
    moving_time_s: 1_200,
    trainingpeaks_id: null,
    detalle: { streams: { bucket_s: 1, sampled_at_s: Array.from({ length: 1_200 }, (_, i) => i), watts: Array.from({ length: 1_200 }, () => 250) } },
  }) as unknown as Actividad;

beforeEach(() => {
  vi.stubEnv("TZ", "UTC"); // como en producción
  vaciarCacheDePicos();
  leerActividades.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe.each([
  ["00:30 en invierno (23:30 UTC del día anterior)", "2026-12-26T23:30:00Z", "2026-12-27"],
  ["00:30 en verano (22:30 UTC del día anterior)", "2026-07-15T22:30:00Z", "2026-07-16"],
  ["01:30 en verano (23:30 UTC del día anterior)", "2026-07-15T23:30:00Z", "2026-07-16"],
  ["mediodía", "2026-07-16T10:00:00Z", "2026-07-16"],
])("a las %s", (_hora, instante, hoy) => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(instante) });
    expect(new Date().getTimezoneOffset()).toBe(0); // la zona del proceso es de verdad UTC
    leerActividades.mockResolvedValue({ ok: true, actividades: [bici("de-hoy", hoy)] });
  });

  it("la actividad de hoy ya cuenta en los totales", async () => {
    const r = await getAthleteTotalsForAthlete(`totales-${instante}`);
    expect(r.state === "ok" && r.totals.disciplines.map((d) => d.recent.count)).toEqual([1]);
  });

  it("y en la curva de potencia", async () => {
    const r = await getMmpForAthlete(`mmp-${instante}`, 90);
    expect(r.ok && r.actual).toMatchObject({ salidas: 1, conPotencia: 1, primera: hoy });
  });

  it("y los picos se calculan con el día de hoy", async () => {
    const r = await getPicosForAthlete(`picos-${instante}`);
    expect(r.ok && r.hoy).toBe(hoy);
  });
});
