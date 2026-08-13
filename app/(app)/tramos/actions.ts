"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { getAccessToken, stravaFetchWithToken } from "@/lib/strava/client";
import { buscarTramos, type ResultadoTramos, type SegmentoStrava } from "@/lib/rutas/segmentos";

/**
 * Igual que en `/instalaciones`, la ubicación viaja en el cuerpo de la action
 * y no en la URL, y no se persiste. La diferencia es que aquí SÍ sale hacia un
 * tercero —Strava, en el `bounds` de la consulta—, cosa inevitable si se le
 * pregunta qué hay alrededor.
 */
const Entrada = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  radioM: z.number().int().min(1_000).max(15_000),
  tipo: z.enum(["running", "riding"]),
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
  await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La búsqueda recibida no es válida." };
  }

  // Los segmentos son de Strava y hacen falta las credenciales DEL ATLETA: sin
  // vincular no hay tramos, y eso se dice tal cual en vez de enseñar una lista
  // vacía que parezca «no hay nada por aquí».
  const token = await getAccessToken();
  if (!token) return { estado: "sin-strava" };

  const { lat, lon, radioM, tipo, exigencia } = parseada.data;

  return buscarTramos({
    centro: { lat, lon },
    radioM,
    tipo,
    exigencia,
    consultar: (ruta) => stravaFetchWithToken<{ segments?: SegmentoStrava[] }>(ruta, token),
  });
}
