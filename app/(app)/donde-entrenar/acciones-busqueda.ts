"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import type { Exigencia } from "@/lib/rutas/exigencia";
import { metrosEnZona } from "@/lib/rutas/exigencia";
import type { DistanciaObjetivo } from "@/lib/rutas/distancia-sesion";
import { describirBusqueda, interpretarBusqueda, type Busqueda } from "@/lib/rutas/interpretar-busqueda";
import { interpretarConIa } from "@/lib/rutas/interpretar-con-ia";

/**
 * El buscador libre de «Dónde entrenar»: de la frase del atleta a lo que buscan
 * las dos fichas de «Al aire libre» — la serie (tramos) y la distancia (ruta).
 *
 * Reglas primero (`interpretar-busqueda.ts`) y la IA solo si no entienden
 * (`interpretar-con-ia.ts`). Lo prescrito en MINUTOS se pasa a metros aquí, con
 * el ritmo de la zona del atleta; sin ese ritmo no se inventa una velocidad.
 */

export type ResultadoBusqueda =
  | {
      estado: "ok";
      /** Lo entendido, en palabras, para que el atleta pueda corregirlo. */
      entendido: string;
      deporte: "carrera" | "bici" | null;
      exigencia: Exigencia | null;
      objetivo: DistanciaObjetivo | null;
      /** Por qué falta una de las dos, si falta. */
      aviso: string | null;
    }
  | { estado: "no-entendida" };

const Entrada = z.object({ texto: z.string().trim().min(1).max(300) });

export async function interpretarLaBusqueda(entrada: unknown): Promise<ResultadoBusqueda> {
  const athlete = await requireAthlete();
  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) return { estado: "no-entendida" };

  const { texto } = parseada.data;
  const busqueda: Busqueda | null = interpretarBusqueda(texto) ?? (await interpretarConIa(texto));
  if (!busqueda) return { estado: "no-entendida" };

  let exigencia: Exigencia | null = null;
  let aviso: string | null = null;
  const s = busqueda.serie;

  if (s) {
    let largoM: number | null = s.metros;
    if (largoM == null && s.segundos != null) {
      if (busqueda.deporte === "bici") {
        aviso = "En bici tus zonas van en vatios: una serie en minutos no se puede pasar a metros.";
      } else {
        const supabase = await createClient();
        const disciplinas = await getAthleteZones(supabase, athlete.id, { ftpWattsEspejo: null, bodyWeightKg: null });
        const zonas = disciplinas?.find((d) => d.disciplineKind === "carrera")?.zones ?? null;
        largoM = zonas ? metrosEnZona(s.segundos, s.zona, zonas) : null;
        if (largoM == null) {
          aviso = zonas
            ? `No tienes ritmo en ${s.zona} para pasar los minutos a metros. Escribe la serie en metros.`
            : "No se han podido cargar tus zonas para pasar los minutos a metros.";
        }
      }
    }
    if (largoM != null && largoM > 0) {
      exigencia = {
        etiqueta: describirBusqueda({ ...busqueda, distanciaTotalM: null }).split(" · ")[0],
        zona: s.zona,
        repeticiones: s.repeticiones,
        largoM,
        pendiente: s.pendiente,
        origen: s.metros != null ? "distancia" : "tiempo",
      };
    }
  }

  const objetivo: DistanciaObjetivo | null =
    busqueda.distanciaTotalM != null
      ? { metros: busqueda.distanciaTotalM, origen: "distancia", segundosSinConvertir: 0 }
      : null;

  return {
    estado: "ok",
    entendido: describirBusqueda(busqueda),
    deporte: busqueda.deporte,
    exigencia,
    objetivo,
    aviso,
  };
}
