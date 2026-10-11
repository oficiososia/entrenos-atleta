import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import {
  getAthletePMC,
  getAthletePmcForecast,
  getAthletePmcVisible,
} from "@/lib/strava/metrics-sql";
import { CTL_WARMUP_DAYS } from "@/lib/strava/metrics";

/**
 * EL ARRANQUE DEL CTL NO ES LA VENTANA QUE SE PINTA.
 *
 * `computePMC` arranca la EWMA en `ctl = 0` en el primer día que recibe. Con
 * tau = 42 d, pedir solo los 28 días que enseña «Hoy» dejaba el CTL a la mitad
 * de su valor, y los 90 de /strava al 88%. Estos tests fijan que lo que se
 * pinta se calcula sobre `CTL_WARMUP_DAYS` de historia (el arreglo de
 * `f3033aa` en el repo del entrenador) y que SOLO se recorta al final.
 *
 * Con una carga constante de 30 TSS/día durante 270 días, el CTL de
 * equilibrio es 30: es la cifra contra la que se mide.
 */

const ATLETA = "11111111-2222-3333-4444-555555555555";
const HOY = "2026-06-09";
const TSS_DIARIO = 30;

function isoBack(days: number): string {
  const d = new Date(`${HOY}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** Una actividad diaria de 30 TSS durante 270 días hasta hoy. */
const ACTIVIDADES = Array.from({ length: 270 }, (_, i) => ({
  start_date_local: `${isoBack(269 - i)}T08:00:00Z`,
  tss: TSS_DIARIO,
}));

/**
 * Cliente falso que RESPETA el `.gte()` sobre `strava_activities`: sin eso el
 * test recibiría siempre los 270 días y no vería el arranque en frío, que es
 * justo lo que pasa en la base de verdad cuando se pide una ventana corta.
 */
function clienteFalso(asignaciones: unknown[] = []) {
  const desdes: string[] = [];
  function from(tabla: string) {
    let desde: string | null = null;
    const api = {
      select: () => api,
      eq: () => api,
      lte: () => api,
      order: () => api,
      gte(columna: string, valor: string) {
        if (tabla === "strava_activities" && columna === "start_date_local") {
          desde = valor;
          desdes.push(valor);
        }
        return api;
      },
      maybeSingle: async () => ({ data: null, error: null }),
      then(
        onFulfilled?: (v: { data: unknown; error: unknown }) => unknown,
        onRejected?: (e: unknown) => unknown,
      ) {
        const data =
          tabla === "strava_activities"
            ? ACTIVIDADES.filter((a) => desde === null || a.start_date_local >= desde)
            : tabla === "workout_assignments"
              ? asignaciones
              : [];
        return Promise.resolve({ data, error: null }).then(onFulfilled, onRejected);
      },
    };
    return api;
  }
  return {
    supabase: { from } as unknown as SupabaseClient<Database>,
    desdes,
  };
}

beforeEach(() => {
  // Solo `Date`: falsear los temporizadores dejaría colgadas las promesas.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${HOY}T12:00:00Z`));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getAthletePmcVisible — «Carga · 28 días» de la pantalla Hoy", () => {
  it("pinta 28 días pero lee CTL_WARMUP_DAYS de historia", async () => {
    const { supabase, desdes } = clienteFalso();
    const puntos = await getAthletePmcVisible(supabase, ATLETA, 28);

    expect(puntos).toHaveLength(28);
    expect(puntos.at(-1)!.date).toBe(HOY);
    // La consulta arranca 180 días atrás, no 28.
    expect(desdes).toHaveLength(1);
    expect(desdes[0].slice(0, 10)).toBe(isoBack(CTL_WARMUP_DAYS));
  });

  it("el CTL de hoy llega al equilibrio (con 28 días de arranque salía ~14,6)", async () => {
    const { supabase } = clienteFalso();
    const puntos = await getAthletePmcVisible(supabase, ATLETA, 28);

    // e^(−180/42) ≈ 1,4% de residuo → por encima de 29.
    expect(puntos.at(-1)!.ctl).toBeGreaterThan(29);
    expect(puntos.at(-1)!.ctl).toBeLessThanOrEqual(TSS_DIARIO);
    // Y el PRIMER día visible ya llega caliente: arrancando en cero valdría
    // 30/42 ≈ 0,7.
    expect(puntos[0].ctl).toBeGreaterThan(28);
  });

  it("contraste: lo que hacía antes la pantalla —pedirle 28 a getAthletePMC— sale a la mitad", async () => {
    const { supabase } = clienteFalso();
    const frio = await getAthletePMC(supabase, ATLETA, 28);

    // 30 · (1 − e^(−28/42)) ≈ 14,6. Es el defecto que se arregla.
    expect(frio.at(-1)!.ctl).toBeLessThan(16);
    expect(frio[0].ctl).toBeLessThan(1);
  });

  it("una ventana visible MAYOR que el arranque no se recorta a 180", async () => {
    const { supabase, desdes } = clienteFalso();
    const puntos = await getAthletePmcVisible(supabase, ATLETA, 240);

    expect(puntos).toHaveLength(240);
    expect(desdes[0].slice(0, 10)).toBe(isoBack(240));
  });
});

describe("getAthletePmcForecast — la PMC de /strava (90 días + 60 de proyección)", () => {
  it("el histórico son 90 días visibles calentados con 180, y el CTL converge", async () => {
    const { supabase, desdes } = clienteFalso();
    const { historical } = await getAthletePmcForecast(supabase, ATLETA, 90, 60);

    expect(historical).toHaveLength(90);
    expect(desdes[0].slice(0, 10)).toBe(isoBack(CTL_WARMUP_DAYS));
    // Con 90 días de arranque valía 30 · (1 − e^(−90/42)) ≈ 26,5.
    expect(historical.at(-1)!.ctl).toBeGreaterThan(29);
  });
});

describe("getAthletePmcForecast — la estructura que vive solo en el bloque", () => {
  // Con las familias de bloques del entrenador, `workouts.structure` puede
  // venir vacía y la estructura estar en `workout_blocks.structure`. El
  // entrenador ya caía al bloque (`d8e2e69`); esta copia no, y ese entreno no
  // sumaba TSS a la proyección.
  const MANANA = (() => {
    const d = new Date(`${HOY}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  })();
  const fila = (estructuraWorkout: unknown, estructuraBloque: unknown) => ({
    id: "a1",
    scheduled_date: MANANA,
    workouts: {
      structure: estructuraWorkout,
      workout_blocks: { structure: estructuraBloque, disciplines: { code: "ciclismo" } },
    },
    workout_sessions: null,
  });
  const hora = { version: 1, steps: [{ type: "interval", duration_s: 3600, target: { zone: "Z4" } }] };
  const media = { version: 1, steps: [{ type: "interval", duration_s: 1800, target: { zone: "Z4" } }] };
  const tssDeManana = (r: { forecast: { date: string; tss: number }[] }) =>
    r.forecast.find((p) => p.date === MANANA)?.tss ?? 0;

  it("si la del entreno no vale, usa la del bloque", async () => {
    const r = await getAthletePmcForecast(clienteFalso([fila(null, hora)]).supabase, ATLETA, 90, 60);
    expect(tssDeManana(r)).toBeGreaterThan(0);
  });

  it("si la del entreno vale, manda ella (el bloque no se suma encima)", async () => {
    const soloEntreno = await getAthletePmcForecast(clienteFalso([fila(media, null)]).supabase, ATLETA, 90, 60);
    const conBloque = await getAthletePmcForecast(clienteFalso([fila(media, hora)]).supabase, ATLETA, 90, 60);
    expect(tssDeManana(soloEntreno)).toBeGreaterThan(0);
    expect(tssDeManana(conBloque)).toBe(tssDeManana(soloEntreno));
  });
});
