import "server-only";

import type { Punto } from "@/lib/geo";
import type { Exigencia } from "@/lib/rutas/exigencia";
import { tramosDeLaZona } from "@/lib/rutas/osm/zonas-queries";
import { COLUMNAS_DE_SEGMENTO_CON_FORMA, segmentoConFormaDeFila, type FilaDeSegmento } from "@/lib/segmentos/segmento";
import { leerMisSegmentos } from "@/lib/segmentos/segmentos-queries";
import { createClient } from "@/lib/supabase/server";

import type { DeporteDondeHacerlo } from "./sesion";
import { CAMINO_MAX_M, type SitioPosible } from "./sitios";

/**
 * Los sitios posibles para la serie, de sus dos fuentes:
 *  · los segmentos de «Mis rutas» de su deporte y sin archivar, con su forma;
 *  · los tramos de «Dónde entrenar» de la zona de la salida (`tramosDeLaZona`:
 *    si la zona no está calculada, se pide y se dice `calculando`).
 *
 * La salida llega ya redondeada (`casa.ts`) y no se guarda: a la base solo va
 * la clave de la celda, como en «Dónde entrenar».
 */
export interface SitiosPosibles {
  sitios: SitioPosible[];
  /** Los tramos de la zona se están calculando: preguntar otra vez en unos segundos. */
  calculando: boolean;
}

/** Lejos de esto (en recta, desde la caja del segmento) no vale ni pedir su forma. */
const margenM = (deporte: DeporteDondeHacerlo) => CAMINO_MAX_M[deporte];

function cercaDeLaCaja(caja: readonly [number, number, number, number], p: Punto, metros: number): boolean {
  const dLat = metros / 111_195;
  const dLon = metros / (111_195 * Math.cos((p.lat * Math.PI) / 180));
  return p.lat >= caja[0] - dLat && p.lat <= caja[2] + dLat && p.lon >= caja[1] - dLon && p.lon <= caja[3] + dLon;
}

async function segmentosCerca(salida: Punto, deporte: DeporteDondeHacerlo): Promise<SitioPosible[]> {
  const lista = await leerMisSegmentos();
  if (lista.estado !== "ok") return [];
  const ids = lista.datos.filter((s) => !s.archivadoAt && s.deporte === deporte && cercaDeLaCaja(s.caja, salida, margenM(deporte))).map((s) => s.id);
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("segmentos").select(COLUMNAS_DE_SEGMENTO_CON_FORMA).in("id", ids);
  if (error) {
    console.error("[donde-hacerlo] segmentos", error.message);
    return [];
  }
  return ((data ?? []) as unknown as FilaDeSegmento[]).flatMap((f) => {
    const s = segmentoConFormaDeFila(f);
    if (!s) return [];
    return [
      {
        id: `segmento:${s.id}`,
        fuente: "segmento" as const,
        nombre: s.nombre,
        linea: s.puntos.map(([lat, lon]) => ({ lat, lon })),
        largoM: s.largoM,
        pendientePct: s.pendientePct,
        desnivelPorKm: s.largoM > 0 ? Math.round((s.subidaM / s.largoM) * 1000) : null,
      },
    ];
  });
}

export async function sitiosPosibles(salida: Punto, deporte: DeporteDondeHacerlo, exigencia: Exigencia): Promise<SitiosPosibles> {
  const [segmentos, tramos] = await Promise.all([
    segmentosCerca(salida, deporte),
    createClient().then((supabase) => tramosDeLaZona(supabase, salida, exigencia)),
  ]);
  const deLaZona: SitioPosible[] =
    tramos.estado === "ok"
      ? tramos.tramos.map((t) => ({
          id: `tramo:${t.id}`,
          fuente: "tramo" as const,
          nombre: t.nombre,
          linea: t.coords,
          largoM: t.largoM,
          pendientePct: t.pendienteMediaPct,
          desnivelPorKm: t.desnivelPorKm,
        }))
      : [];
  if (tramos.estado === "error") console.warn("[donde-hacerlo] tramos", tramos.motivo);
  return { sitios: [...segmentos, ...deLaZona], calculando: tramos.estado === "calculando" };
}
