"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import type { TramoEncontrado } from "@/lib/rutas/osm/buscar";
import { tramosDeZona } from "@/lib/rutas/osm/zonas";

/**
 * Tramos donde caben las series, sobre OpenStreetMap y con la elevación del
 * IGN. Se leen PRECALCULADOS: el porqué está en `lib/rutas/osm/zonas.ts`.
 *
 * Sustituye a los segmentos de Strava, que se apagan el 1 de septiembre de
 * 2026. Esto no tiene tope, ni caducidad, ni cláusulas sobre el dato.
 */
const Entrada = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  exigencia: z.object({
    etiqueta: z.string().min(1),
    zona: z.string().min(1),
    repeticiones: z.number().int().positive(),
    largoM: z.number().int().positive(),
    pendiente: z.object({ min: z.number(), max: z.number() }),
    origen: z.enum(["distancia", "tiempo"]),
  }),
});

export type ResultadoTramos =
  | { estado: "ok"; tramos: TramoEncontrado[] }
  /** Por aquí todavía no se ha calculado. NO es «no hay tramos». */
  | { estado: "sin-zona" }
  | { estado: "error"; motivo: string };

export async function buscarTramosCerca(entrada: unknown): Promise<ResultadoTramos> {
  await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La búsqueda recibida no es válida." };
  }

  const { lat, lon, exigencia } = parseada.data;
  return tramosDeZona({ lat, lon }, exigencia);
}
