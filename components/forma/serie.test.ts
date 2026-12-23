/**
 * Hoy y el Calendario dicen la MISMA forma para el mismo día (23-dic-2026).
 *
 * Las dos pantallas piden el PMC con ventanas distintas (Hoy, 43 días de
 * historia sin previsión; el Calendario, el mes elegido con margen y dos
 * semanas de previsión) y lo pasan por `components/forma/serie`. Este test
 * recorre ese camino entero, con el `getAthletePmcForecast` de verdad sobre
 * un PMC ya calculado, y falla si un recorte, un mapeo o la previsión hacen
 * que las cifras de hoy (o las de un día pasado) se separen.
 */
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { computePMC } from "@/lib/actividades/metrics";
import { getAthletePmcForecast, type PmcCompleto } from "@/lib/actividades/metrics-sql";

import { graficaDeForma } from "./forma";
import { hastaElDia, serieDelPmc } from "./serie";

const HOY = "2026-12-23";
const AID = "atleta";
// Con `pmc` y `cargaPorDia` dados, la previsión no lee nada de la base.
const sinBase = null as unknown as SupabaseClient<Database>;

function sumar(iso: string, dias: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/**
 * 200 días de carga que sube y baja, hasta hoy. Hoy, una sesión muy dura: así
 * las cifras de hoy no se confunden con las de ayer al redondear.
 */
function pmcDePrueba(): PmcCompleto {
  const diarios = Array.from({ length: 200 }, (_, i) => ({
    date: sumar(HOY, i - 199),
    tss: i === 199 ? 260 : i % 7 === 0 ? 0 : 40 + ((i * 37) % 50) + Math.floor(i / 10),
  }));
  return { global: computePMC(diarios), porDisciplina: {} as PmcCompleto["porDisciplina"] };
}

/** Lo puesto para las dos semanas que vienen (la previsión del Calendario). */
const puesto = new Map(Array.from({ length: 30 }, (_, i) => [sumar(HOY, i + 1), 60] as const));

/** Las cifras de la tarjeta: las mismas que pinta `<TarjetaDeForma>`. */
function cifras(serie: Parameters<typeof graficaDeForma>[0]) {
  const g = graficaDeForma(serie);
  if (!g) throw new Error("sin gráfica");
  return g.hoy;
}

async function cifrasDeHoy(pmc: PmcCompleto) {
  // Como `app/(app)/page.tsx`: 43 días, sin previsión, solo lo medido.
  const p = await getAthletePmcForecast(sinBase, AID, 43, 0, { pmc, cargaPorDia: puesto, hoy: HOY });
  return cifras(serieDelPmc({ historical: p.historical }));
}

async function cifrasDelCalendario(pmc: PmcCompleto, dia: string, historico: number, futuro: number) {
  // Como `app/(app)/calendario/page.tsx`: el rango del mes con margen y previsión.
  const p = await getAthletePmcForecast(sinBase, AID, historico, futuro, { pmc, cargaPorDia: puesto, hoy: HOY });
  return cifras(hastaElDia(serieDelPmc(p), dia, HOY));
}

describe("la forma de un día es la misma en Hoy y en el Calendario", () => {
  const pmc = pmcDePrueba();
  const deHoy = pmc.global.at(-1)!;

  it("hoy: las tres cifras coinciden, sea cual sea la ventana del Calendario", async () => {
    const ayer = pmc.global.at(-2)!;
    expect(Math.round(ayer.atl)).not.toBe(Math.round(deHoy.atl)); // el test distingue hoy de ayer
    const enHoy = await cifrasDeHoy(pmc);
    expect(enHoy).toEqual({ ctl: Math.round(deHoy.ctl), atl: Math.round(deHoy.atl), tsb: Math.round(deHoy.tsb) });
    for (const [historico, futuro] of [
      [65, 22],
      [96, 14],
      [180, 40],
    ]) {
      expect(await cifrasDelCalendario(pmc, HOY, historico, futuro)).toEqual(enHoy);
    }
  });

  it("un día futuro elegido en el Calendario pinta lo medido hasta hoy, no la previsión", async () => {
    expect(await cifrasDelCalendario(pmc, sumar(HOY, 5), 65, 22)).toEqual(await cifrasDeHoy(pmc));
  });

  it("un día pasado: las cifras son las de ESE día en la misma serie", async () => {
    const dia = sumar(HOY, -10);
    const punto = pmc.global.find((p) => p.date === dia)!;
    expect(await cifrasDelCalendario(pmc, dia, 65, 22)).toEqual({
      ctl: Math.round(punto.ctl),
      atl: Math.round(punto.atl),
      tsb: Math.round(punto.tsb),
    });
  });
});
