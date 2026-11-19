import "server-only";

import { cache } from "react";

import { esFaltaDeEsquema, leerActividades, leerTodas } from "@/lib/actividades/leer";
import { currentAthleteIdOrNull } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { aligerar, DEPORTE_DE_LA_RUTA, lineasPorFuente, salidasDelMapa, type LineaDeUnaFuente, type RutaEnElMapa, type SalidaEnElMapa } from "./mapa-de-trazas";
import { resumenDeFila, type FilaDeRuta } from "./mis-rutas";

/**
 * LO QUE PINTA EL MAPA DE «MIS RUTAS» (`/rutas/mapa`) del atleta que ha
 * entrado: sus salidas con GPS y sus rutas guardadas, ya aligeradas
 * (`mapa-de-trazas.ts`). SOLO LEE: la traza de cada actividad se guarda al
 * traer su detalle (`lib/intervals-icu/detalle.ts`), nunca al abrir el mapa.
 *
 * De dónde sale cada línea:
 *   · `actividad_trazas.polilinea` (migración 20261118110000 de
 *     entrenos-online): la traza resumida de lo que llega por intervals.icu
 *     (`i…`) y, desde el 19-nov-2026, la de los .FIT de bici y carrera al aire
 *     libre que reimporta el entrenador (`tp-…`);
 *   · `trainingpeaks_detalle.detalle->>'traza'`: la línea simplificada de los
 *     .FIT importados de TrainingPeaks (sin tiempo: vale para dibujar). Es lo
 *     único que hay de lo que no se reimporta (aguas abiertas, senderismo) o
 *     aún no se ha reimportado;
 * y de qué deporte y de qué día es, de la lectura única de actividades
 * (`leerActividades`), que además funde la misma sesión de las dos fuentes.
 *
 * CADA SALIDA, UNA LÍNEA. Las líneas van por el id de su FUENTE, y de cada
 * sesión se pinta una sola (`salidasDelMapa`): la de intervals.icu si la
 * tiene; si no, la de TrainingPeaks — y de esta, la traza resumida gana a la
 * línea del detalle (las dos tienen el mismo id `tp-…`: la segunda pisa a la
 * primera al montar el mapa de abajo).
 *
 * Sin la tabla de trazas (Nexo desplegado antes que la migración) se pinta lo
 * de TrainingPeaks y no se rompe. La RLS deja ver solo lo suyo; el filtro por
 * atleta va igual (el índice es por atleta).
 *
 * PRIVACIDAD: estas líneas dicen dónde vive. Solo las lee esta pantalla, para
 * el propio atleta; nada de aquí va al grupo.
 */
export type LecturaDelMapa = { estado: "ok"; salidas: SalidaEnElMapa[]; rutas: RutaEnElMapa[] } | { estado: "error" };

type FilaDeTraza = LineaDeUnaFuente;

/** Las rutas guardadas, con su línea aligerada (menos que una salida: es la que se mira). */
function rutasDelMapa(filas: ReadonlyArray<FilaDeRuta>): RutaEnElMapa[] {
  const out: RutaEnElMapa[] = [];
  for (const fila of filas) {
    const r = resumenDeFila(fila);
    const p = r && fila.puntos ? aligerar(fila.puntos, 5, 600) : null;
    if (r && p) out.push({ id: r.id, nombre: r.nombre, d: DEPORTE_DE_LA_RUTA[r.deporte], largoM: r.largoM, subidaM: r.subidaM, p });
  }
  return out;
}

export const leerElMapaDeMisRutas = cache(async (): Promise<LecturaDelMapa> => {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "ok", salidas: [], rutas: [] };
  const supabase = await createClient();

  const [actividades, resumidas, tp, rutas] = await Promise.all([
    leerActividades(supabase, { athleteIds: [athleteId], soloCarga: true }),
    leerTodas<FilaDeTraza>((desde, hasta) =>
      supabase.from("actividad_trazas").select("actividad_id, polilinea").eq("athlete_id", athleteId).order("actividad_id").range(desde, hasta),
    ),
    leerTodas<FilaDeTraza>((desde, hasta) =>
      supabase
        .from("trainingpeaks_detalle")
        .select("actividad_id, polilinea:detalle->>traza")
        .not("detalle->>traza", "is", null)
        .order("actividad_id")
        .range(desde, hasta),
    ),
    supabase.from("athlete_routes").select("id, nombre, deporte, origen, largo_m, subida_m, en_linea_recta, puntos").eq("athlete_id", athleteId).order("created_at", { ascending: false }),
  ]);

  if (!actividades.ok) return { estado: "error" };
  // Las tres fuentes de líneas son accesorias una a una: la que falta (o aún no existe) no tumba el mapa.
  for (const [nombre, error] of [["actividad_trazas", resumidas.error], ["trainingpeaks_detalle", tp.error], ["athlete_routes", rutas.error]] as const) {
    if (!error) continue;
    if (esFaltaDeEsquema(error)) console.warn(`[rutas.mapa] ${nombre} aún no existe: el mapa sale sin ello.`);
    else console.error(`[rutas.mapa] ${nombre}`, error.message);
  }

  const trazas = lineasPorFuente(tp.filas, resumidas.filas);

  return {
    estado: "ok",
    salidas: salidasDelMapa(actividades.actividades, trazas),
    rutas: rutasDelMapa(rutas.error ? [] : ((rutas.data ?? []) as FilaDeRuta[])),
  };
});
