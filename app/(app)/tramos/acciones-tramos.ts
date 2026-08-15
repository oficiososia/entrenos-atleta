"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { buscarTramosOsm, type ResultadoTramosOsm } from "@/lib/rutas/osm/buscar";

/**
 * Busca tramos sobre OpenStreetMap + elevación del IGN.
 *
 * Sustituye a los segmentos de Strava, que dejan de estar disponibles el
 * 1 de septiembre de 2026: su `segments/explore` pasa a ser exclusivo de
 * aplicaciones aprobadas de más de 10.000 usuarios. Esto no tiene tope, ni
 * caducidad, ni cláusulas sobre qué se puede hacer con el dato.
 *
 * La ubicación viaja en el cuerpo y no se persiste; a Overpass le llega
 * redondeada a una casilla de ~111 m.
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

export async function buscarTramosCerca(entrada: unknown): Promise<ResultadoTramosOsm> {
  await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La búsqueda recibida no es válida." };
  }

  const { lat, lon, exigencia } = parseada.data;
  return buscarTramosOsm({ atleta: { lat, lon }, exigencia });
}
