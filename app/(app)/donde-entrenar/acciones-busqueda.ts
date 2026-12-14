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
import { limiteEnMemoria } from "@/lib/seguridad/limite-en-memoria";
import type { ZoneRange } from "@/lib/zones";

/**
 * El buscador libre de «Dónde entrenar»: de la frase del atleta a lo que buscan
 * las dos fichas de «Al aire libre» — la serie (tramos) y la distancia (ruta).
 *
 * Reglas primero (`interpretar-busqueda.ts`) y la IA solo si no entienden
 * (`interpretar-con-ia.ts`). Lo prescrito en MINUTOS se pasa a metros aquí, con
 * el ritmo de la zona del atleta; sin ese ritmo no se inventa una velocidad.
 *
 * En bici NUNCA se pasa: sus zonas van en vatios (W/kg) y la potencia no da
 * velocidad sin pendiente, viento y posición. Se dice, y lo que la frase sí
 * mida (la distancia total, una subida en km) se busca igual.
 */

export type ResultadoBusqueda =
  | {
      estado: "ok";
      /** Lo entendido, en palabras, para que el atleta pueda corregirlo. */
      entendido: string;
      deporte: "carrera" | "bici" | null;
      exigencia: Exigencia | null;
      objetivo: DistanciaObjetivo | null;
      /** Salida en bici a un puerto (ver `Busqueda.puerto`). */
      puerto: { nombre: string | null } | null;
      /** Por qué falta una de las dos, si falta. */
      aviso: string | null;
    }
  | { estado: "no-entendida" };

const Entrada = z.object({ texto: z.string().trim().min(1).max(300) });

/**
 * Las llamadas a la IA por atleta y hora (auditoría 31-oct, bajos: el buscador no
 * tenía tope). Las reglas siguen sin tope: pasado este, solo se pierde la IA y la
 * frase sale como «no entendida». Holgado para una persona que prueba frases.
 */
const IA_POR_ATLETA_Y_HORA = 30;
const LIMITE_DE_LA_IA = limiteEnMemoria(IA_POR_ATLETA_Y_HORA, 60 * 60_000);

export async function interpretarLaBusqueda(entrada: unknown): Promise<ResultadoBusqueda> {
  const athlete = await requireAthlete();
  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) return { estado: "no-entendida" };

  const { texto } = parseada.data;
  const busqueda: Busqueda | null =
    interpretarBusqueda(texto) ?? (LIMITE_DE_LA_IA.permitir(athlete.id, Date.now()) ? await interpretarConIa(texto) : null);
  if (!busqueda) return { estado: "no-entendida" };

  let exigencia: Exigencia | null = null;
  const avisos: string[] = [];
  const s = busqueda.serie;
  const bici = busqueda.deporte === "bici";

  // Las zonas de ritmo, solo si hacen falta y una sola vez.
  let zonasLeidas: Promise<ZoneRange[] | null> | null = null;
  const zonasDeRitmo = () =>
    (zonasLeidas ??= createClient()
      .then((supabase) => getAthleteZones(supabase, athlete.id, { ftpWattsEspejo: null, bodyWeightKg: null }))
      .then((d) => d?.find((x) => x.disciplineKind === "carrera")?.zones ?? null));

  if (s) {
    let largoM: number | null = s.metros;
    if (largoM == null && s.segundos != null) {
      if (bici) {
        avisos.push(
          "En bici tus zonas van en vatios: una serie en minutos no se puede pasar a metros. Para buscar tramos, escribe cuánto mide cada una («4x2 km en subida»).",
        );
      } else if (!s.zona) {
        avisos.push("Para pasar los minutos a metros hace falta la zona («8x3' en Z4»). O escribe la serie en metros.");
      } else {
        const zonas = await zonasDeRitmo();
        largoM = zonas ? metrosEnZona(s.segundos, s.zona, zonas) : null;
        if (largoM == null) {
          avisos.push(
            zonas
              ? `No tienes ritmo en ${s.zona} para pasar los minutos a metros. Escribe la serie en metros.`
              : "No se han podido cargar tus zonas para pasar los minutos a metros.",
          );
        }
      }
    }
    if (largoM != null && largoM > 0) {
      exigencia = {
        etiqueta: describirBusqueda({ ...busqueda, distanciaTotalM: null, duracionTotal: null }).split(" · ")[0],
        zona: s.zona,
        repeticiones: s.repeticiones,
        largoM,
        pendiente: s.pendiente,
        origen: s.metros != null ? "distancia" : "tiempo",
      };
    }
  }

  let objetivo: DistanciaObjetivo | null =
    busqueda.distanciaTotalM != null
      ? { metros: busqueda.distanciaTotalM, origen: "distancia", segundosSinConvertir: 0 }
      : null;

  const d = busqueda.duracionTotal;
  if (!objetivo && d) {
    if (bici) {
      avisos.push(
        busqueda.puerto?.nombre
          ? "En bici tus zonas van en vatios: las horas no se pueden pasar a kilómetros, así que la ruta al puerto mide lo que mida."
          : "En bici tus zonas van en vatios: una salida en horas no se puede pasar a kilómetros. Para la ruta, escribe la distancia («60 km en bici»).",
      );
    } else if (!d.zona) {
      avisos.push("Para pasar el tiempo a kilómetros hace falta la zona («1 h en Z2») o la distancia («12 km»).");
    } else {
      const zonas = await zonasDeRitmo();
      const metros = zonas ? metrosEnZona(d.segundos, d.zona, zonas) : null;
      if (metros != null && metros > 0) {
        objetivo = { metros, origen: "tiempo", segundosSinConvertir: 0 };
      } else {
        avisos.push(
          zonas
            ? `No tienes ritmo en ${d.zona} para pasar el tiempo a kilómetros. Escribe la distancia.`
            : "No se han podido cargar tus zonas para pasar el tiempo a kilómetros.",
        );
      }
    }
  }

  return {
    estado: "ok",
    entendido: describirBusqueda(busqueda),
    deporte: busqueda.deporte,
    exigencia,
    objetivo,
    puerto: busqueda.puerto,
    aviso: avisos.length > 0 ? avisos.join(" ") : null,
  };
}
