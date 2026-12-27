/**
 * LO QUE LEE ANALÍTICA (23-dic-2026), en un sitio. La portada y las cinco
 * pantallas de detalle piden aquí; `cache()` hace que, dentro de una petición,
 * la fila de la lista y su mini gráfica compartan UNA lectura.
 *
 * Son las lecturas que Analítica ya hacía, ni una más pesada:
 *  · la forma: `getPmcForecastForAthlete` (365 días cuestan lo mismo que 90: la
 *    serie se calienta igual y solo cambia cuánto se recorta), sin previsión;
 *  · las curvas: `getPicosForAthlete` + `getUmbralesVigentes`, las DOS de
 *    siempre. La petición nunca calcula: enseña la copia guardada y el
 *    recálculo va en `after()` (ver `cached-queries.ts`). No se toca;
 *  · la potencia de carrera: la misma fila guardada (`getRunPowerForAthlete`);
 *  · las zonas: el agregado de 28 días de pulso;
 *  · el volumen: los RESÚMENES (sin detalle ni streams) de las últimas 12
 *    semanas. Sustituye a los totales de todo el histórico de la página vieja.
 */
import { cache } from "react";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/athlete/agenda";
import { estadoDeLaForma, formaHasta } from "@/lib/athlete/datos-de-la-forma";
import { leerDatosDeLaForma } from "@/lib/athlete/ventana-reciente";
import { leerActividades } from "@/lib/actividades/leer";
import {
  getPicosForAthlete,
  getPmcForecastForAthlete,
  getRunPowerForAthlete,
  getZonesAggregateForAthlete,
} from "@/lib/actividades/cached-queries";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import { primerLunes, volumenSemanal, type VolumenSemanal } from "@/lib/actividades/volumen-semanal";
import type { PuntoDeLaPmc } from "@/components/forma/forma";
import { hastaElDia, serieDelPmc } from "@/components/forma/serie";

/**
 * La forma del último año, día a día, solo con lo que se pinta. Si pueden
 * faltar actividades, acaba en el último día con datos (`sinDatosDesde`): para
 * saberlo se lee, a la vez, la misma ventana que «Hoy».
 */
export const leerForma = cache(
  async (): Promise<{ ok: true; serie: PuntoDeLaPmc[]; sinDatosDesde: string | null } | { ok: false }> => {
    const athlete = await requireAthlete();
    const hoy = todayIso();
    const [pmc, datos] = await Promise.all([getPmcForecastForAthlete(athlete.id, 365, 0), leerDatosDeLaForma(athlete.id, hoy)]);
    if (pmc.estado === "error") return { ok: false };
    // Lo medido, por el mismo camino que Hoy y el Calendario (`components/forma/serie`).
    const sinDatosDesde = formaHasta(estadoDeLaForma({ hoy, ...datos, serie: pmc.historical }));
    const serie = serieDelPmc({ historical: pmc.historical });
    return { ok: true, serie: sinDatosDesde ? hastaElDia(serie, sinDatosDesde, hoy) : serie, sinDatosDesde };
  },
);

export const SEMANAS_DE_VOLUMEN = 12;

/** Las horas de las últimas 12 semanas, por deporte. */
export const leerVolumen = cache(
  async (): Promise<{ ok: true; hoy: string; volumen: VolumenSemanal } | { ok: false }> => {
    const athlete = await requireAthlete();
    const supabase = await createClient();
    const hoy = todayIso();
    const lectura = await leerActividades(supabase, {
      athleteIds: [athlete.id],
      desde: primerLunes(hoy, SEMANAS_DE_VOLUMEN),
    });
    if (!lectura.ok) {
      console.error("[analitica] volumen", lectura.error);
      return { ok: false };
    }
    return { ok: true, hoy, volumen: volumenSemanal(lectura.actividades, hoy, SEMANAS_DE_VOLUMEN) };
  },
);

/**
 * Las curvas guardadas (potencia y ritmo) y los umbrales vigentes: las mismas
 * dos lecturas, a la vez, que hacía `PicosSection`.
 */
export const leerCurvas = cache(async () => {
  const athlete = await requireAthlete();
  const supabase = await createClient();
  const [lectura, vigentes] = await Promise.all([
    getPicosForAthlete(athlete.id),
    getUmbralesVigentes(
      supabase,
      athlete.id,
      typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0 ? athlete.body_weight_kg : null,
    ),
  ]);
  return { lectura, vigentes };
});

/** La potencia de carrera de 90 días, de la fila guardada de los picos. */
export const leerPotenciaDeCarrera = cache(async () => {
  const athlete = await requireAthlete();
  return getRunPowerForAthlete(athlete.id, 90);
});

export const DIAS_DE_ZONAS = 28;
export type DeporteDeZonas = "all" | "ciclismo" | "carrera";

/** El tiempo en cada zona de pulso de los últimos 28 días. */
export const leerZonas = cache(async (deporte: DeporteDeZonas = "all") => {
  const athlete = await requireAthlete();
  return getZonesAggregateForAthlete(athlete.id, DIAS_DE_ZONAS, "hr", deporte);
});
