"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { MOTIVO_TOPE_SERVICIOS_EXTERNOS, permitirServicioExterno } from "@/lib/seguridad/limite-servicios-externos";
import { createClient } from "@/lib/supabase/server";
import { tramosDeLaZona, type ResultadoTramos } from "@/lib/rutas/osm/zonas-queries";

/**
 * Tramos donde caben las series, sobre OpenStreetMap y con la elevación del
 * IGN, de la zona que cubre al atleta (`lib/rutas/osm/zonas-queries.ts`). Si la
 * zona aún no está calculada, se calcula en segundo plano y la pantalla vuelve
 * a preguntar mientras dice «calculando».
 *
 * La ubicación viaja en el cuerpo de la acción y no se guarda: a la base solo
 * llega la clave de la celda.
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

export async function buscarTramosCerca(entrada: unknown): Promise<ResultadoTramos> {
  const athlete = await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La búsqueda recibida no es válida." };
  }
  // Tope por atleta al proxy de un servicio gratuito (auditoría 13-dic).
  if (!permitirServicioExterno("tramos", athlete.id)) return { estado: "error", motivo: MOTIVO_TOPE_SERVICIOS_EXTERNOS };

  const { lat, lon, exigencia } = parseada.data;
  return tramosDeLaZona(await createClient(), { lat, lon }, exigencia);
}
