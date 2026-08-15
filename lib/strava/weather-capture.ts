import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import type { CondicionMeteo } from "@/lib/meteo/tipos";
import type { ResultadoWbgt } from "@/lib/meteo/wbgt";
import { debeCapturar, primerPuntoDeRuta, type PuntoDeCaptura } from "./weather-geo";

/**
 * Captura y persiste el clima de una actividad de Strava, EN EL MOMENTO en
 * que se empareja (o se sincroniza por primera vez) — nunca bajo demanda.
 *
 * POR QUÉ AL EMPAREJAR Y NO BAJO DEMANDA (los dos motivos viven también en la
 * cabecera de la migración `20260815120000_strava_activities_weather.sql`,
 * duplicados a propósito: quien lea solo el código, o solo la migración,
 * tiene que entender igual por qué existe esto):
 *
 *   1. El archivo de reanálisis que sirve Open-Meteo (ERA5/ECMWF) SE
 *      RECALCULA con el tiempo. Preguntar "qué tiempo hacía en esta
 *      actividad" dentro de seis meses puede devolver un número distinto al
 *      de hoy. Un dato histórico que cambia bajo los pies no sirve para
 *      comparar entrenos entre sí.
 *   2. La API HISTÓRICA de Open-Meteo no está en el plan gratuito; la de
 *      PRONÓSTICO sí, y solo cubre una ventana de unos días hacia atrás.
 *      Capturar justo al emparejar cae siempre dentro de esa ventana.
 *
 * Por eso `debeCapturar` (`./weather-geo.ts`) es una comprobación de
 * IDEMPOTENCIA, no de caché: una vez que `weather` tiene valor, no se vuelve
 * a pedir NUNCA — es un hecho pasado, no algo que expire.
 *
 * ---------------------------------------------------------------------------
 * DISEÑO: por qué `obtenerCondicionEn`/`calcularWbgt` se INYECTAN en vez de
 * importarse directamente de `lib/meteo/`
 * ---------------------------------------------------------------------------
 * Este módulo consume el contrato de `lib/meteo/` (tipos `CondicionMeteo` /
 * `ResultadoWbgt`, y las firmas de `obtenerCondicionEn` / `calcularWbgt`) tal
 * cual, sin modificarlo — ese árbol lo construye otro agente en paralelo y no
 * es de esta incumbencia. Los TIPOS se importan directamente (`import type`,
 * se borran en tiempo de ejecución: no generan un `require`/`import` real, así
 * que este fichero ni sus tests dependen de que `lib/meteo/` exista ya en
 * disco). Las FUNCIONES, en cambio, se piden como parámetro
 * (`DependenciasClima`) en vez de importarse por valor:
 *
 *   - Permite testear `capturarClimaDeActividad` HOY con dobles de prueba,
 *     sin esperar a que `lib/meteo/` aterrice (ver `weather-capture.test.ts`).
 *   - El punto de llamada real (sync manual o el webhook — ninguno de los dos
 *     es de esta incumbencia, ver más abajo) importa las funciones reales:
 *
 *       import { obtenerCondicionEn } from "@/lib/meteo/open-meteo";
 *       import { calcularWbgt } from "@/lib/meteo/wbgt";
 *       await capturarClimaDeActividad(supabase, actividad, {
 *         obtenerCondicionEn,
 *         calcularWbgt,
 *       });
 *
 * ---------------------------------------------------------------------------
 * ESTA FUNCIÓN NUNCA PUEDE TUMBAR EL EMPAREJAMIENTO QUE LA LLAMA
 * ---------------------------------------------------------------------------
 * Mismo criterio que `proposeThresholdsToCoach` en `app/(app)/zonas/actions.ts`:
 * cualquier fallo —red, parseo, permisos de BD— se atrapa aquí dentro, se dice
 * con `console.warn` (nunca se traga en silencio: "la consulta falló" y "no
 * hay datos" son cosas DISTINTAS, y este módulo las devuelve como estados
 * distintos de `ResultadoCaptura`) y se devuelve como resultado, nunca como
 * excepción. Quien llama puede ignorar el resultado sin arriesgar nada.
 *
 * ---------------------------------------------------------------------------
 * DE DÓNDE SALE LA COORDENADA, Y POR QUÉ SOLO 2 DECIMALES
 * ---------------------------------------------------------------------------
 * Del primer punto de `map_polyline` (ver `primerPuntoDeRuta`), redondeado a 2
 * decimales antes de que salga de este proceso: el modelo meteorológico
 * resuelve en una rejilla de ~7 km, así que más cifras no ganan precisión,
 * solo cuestan privacidad. Esa coordenada viaja como ARGUMENTO de función
 * hasta `obtenerCondicionEn` — nunca se construye aquí una URL ni una query
 * string con ella, así que no puede acabar en logs de acceso ni en un
 * `Referer`. (Esa garantía es de ESTE módulo; cómo llama `lib/meteo/` a
 * Open-Meteo por debajo no es de su incumbencia.)
 *
 * ---------------------------------------------------------------------------
 * GANCHO PARA ACLIMATACIÓN AL CALOR — NO IMPLEMENTADO AQUÍ A PROPÓSITO
 * ---------------------------------------------------------------------------
 * Con `weather.condicion.temperaturaC` + `weather.condicion.humedadPct` +
 * `weather.instanteConsultadoIso` de CADA actividad guardada, se puede
 * construir más adelante un índice de aclimatación real del atleta al calor
 * (cuántos días lleva expuesto antes de esta sesión), y con él pesar un WBGT
 * de 25 °C distinto en marzo que en agosto. No se construye ese cálculo
 * aquí — fuera de encargo — pero el dato que hace falta para hacerlo YA queda
 * guardado por esta función:
 *
 *   // TODO(aclimatación): cuando se aborde, leer weather.condicion.{temperaturaC,
 *   // humedadPct} + weather.instanteConsultadoIso de las N actividades previas
 *   // del atleta (mismo patrón de ventana que lib/athlete/max-hr.ts) y derivar
 *   // un índice de exposición acumulada al calor.
 *
 * ---------------------------------------------------------------------------
 * QUÉ NO HACE ESTE FICHERO (fuera de su incumbencia, `lib/strava/weather-*.ts`)
 * ---------------------------------------------------------------------------
 * No decide CUÁNDO se llama. El punto de llamada natural es justo después del
 * upsert que empareja la actividad — en el sync manual
 * (`app/api/strava/sync/route.ts`) y, si se decide extenderlo, en el webhook
 * (`lib/strava/webhook.ts`) —, pero wirearlo ahí no es responsabilidad de este
 * módulo: ver el "GAP CONOCIDO" en la migración sobre por qué el camino del
 * webhook (rol `anon`, sin sesión) necesitaría además una RPC nueva.
 */

type SC = SupabaseClient<Database>;

/** Lo mínimo que hace falta de una fila de `strava_activities` para intentar la captura. */
export interface ActividadParaCapturaClima {
  id: number;
  athleteId: string;
  /** `map_polyline` tal cual está en BD. `null` si la actividad no tiene GPS. */
  mapPolyline: string | null;
  /** `start_date_local` tal cual — el instante que se le pide al pronóstico. */
  startDateLocal: string;
  /**
   * El valor ACTUAL de la columna `weather`, leído por quien llama justo
   * antes (normalmente ya lo tiene, viene en la misma fila que acaba de
   * emparejar). Gobierna la idempotencia — ver `debeCapturar`.
   */
  weatherActual: unknown;
}

/**
 * Las dos funciones de `lib/meteo/` que este módulo necesita, inyectadas —
 * ver el porqué en la cabecera del fichero.
 */
export interface DependenciasClima {
  obtenerCondicionEn: (
    lat: number,
    lon: number,
    instanteIso: string,
  ) => Promise<
    | { ok: true; condicion: CondicionMeteo | null }
    | { ok: false; error: string }
  >;
  calcularWbgt: (
    condicion: CondicionMeteo,
    lat: number,
    lon: number,
    instanteIso: string,
  ) => ResultadoWbgt;
}

/**
 * Lo que se persiste en `strava_activities.weather`. `version` existe para
 * poder cambiar la forma el día de mañana sin tener que migrar filas viejas a
 * ciegas: un lector futuro puede mirar `version` y saber qué esperar.
 */
export interface RegistroClimaActividad {
  version: 1;
  condicion: CondicionMeteo;
  wbgt: ResultadoWbgt;
  /** La coordenada REDONDEADA (2 decimales) que de verdad se consultó. */
  coordenadaCapturada: PuntoDeCaptura;
  /** El `startDateLocal` usado como instante de consulta. */
  instanteConsultadoIso: string;
}

/**
 * `error` (consulta que falló: red, cuota, respuesta inválida) y
 * `sin_condicion` (consulta que respondió OK pero no hay dato para ese
 * punto/instante) son cosas DISTINTAS — la regla del proyecto contra "la
 * consulta falló" mostrado como "no hay datos" aplica aquí igual que en
 * cualquier otra pantalla.
 */
export type ResultadoCaptura =
  | { estado: "capturado" }
  | { estado: "ya_tenia" }
  | { estado: "sin_ruta" }
  | { estado: "sin_condicion" }
  | { estado: "fallo"; motivo: string };

function mensajeError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Punto de entrada. Nunca lanza: cualquier fallo se atrapa, se registra con
 * `console.warn` y se devuelve como `{ estado: "fallo", motivo }`.
 */
export async function capturarClimaDeActividad(
  supabase: SC,
  actividad: ActividadParaCapturaClima,
  deps: DependenciasClima,
): Promise<ResultadoCaptura> {
  try {
    if (!debeCapturar(actividad.weatherActual)) {
      return { estado: "ya_tenia" };
    }

    const punto = primerPuntoDeRuta(actividad.mapPolyline);
    if (!punto) {
      // Rodillo, piscina, cualquier sesión sin GPS: no hay sitio que
      // consultar. No es un error — no se registra ni con warn.
      return { estado: "sin_ruta" };
    }

    let respuesta: Awaited<ReturnType<DependenciasClima["obtenerCondicionEn"]>>;
    try {
      respuesta = await deps.obtenerCondicionEn(
        punto.lat,
        punto.lon,
        actividad.startDateLocal,
      );
    } catch (e) {
      console.warn(
        `[weather-capture] obtenerCondicionEn lanzó una excepción para la actividad ${actividad.id} (el emparejamiento sigue OK):`,
        e,
      );
      return { estado: "fallo", motivo: mensajeError(e) };
    }

    if (!respuesta.ok) {
      console.warn(
        `[weather-capture] fallo consultando el clima de la actividad ${actividad.id} (el emparejamiento sigue OK): ${respuesta.error}`,
      );
      return { estado: "fallo", motivo: respuesta.error };
    }

    if (respuesta.condicion === null) {
      // Consulta OK, pero sin dato para ese punto/instante (p. ej. fuera de
      // la ventana que cubre el modelo). Explícito, no se confunde con fallo.
      return { estado: "sin_condicion" };
    }

    const condicion = respuesta.condicion;

    let wbgt: ResultadoWbgt;
    try {
      wbgt = deps.calcularWbgt(condicion, punto.lat, punto.lon, actividad.startDateLocal);
    } catch (e) {
      console.warn(
        `[weather-capture] calcularWbgt lanzó una excepción para la actividad ${actividad.id} (el emparejamiento sigue OK):`,
        e,
      );
      return { estado: "fallo", motivo: mensajeError(e) };
    }

    const registro: RegistroClimaActividad = {
      version: 1,
      condicion,
      wbgt,
      coordenadaCapturada: punto,
      instanteConsultadoIso: actividad.startDateLocal,
    };

    // `database.types.ts` todavía no conoce la columna `weather` — se
    // regenera (`supabase gen types`) cuando la migración
    // `20260815120000_strava_activities_weather.sql` se aplique de verdad, no
    // antes (esta tarea la deja sin aplicar a propósito). El cliente de
    // Supabase tipa `.update()` con un `RejectExcessProperties` que rechaza
    // CUALQUIER columna fuera del esquema conocido, incluso pasada por una
    // intersección de tipos — así que el único hueco honesto hasta el
    // recodegen es este `as`, acotado a esta única llamada (no un `any` que
    // se filtre al resto del fichero). Se retira solo con volver a generar
    // `database.types.ts`.
    type UpdateConClima = Database["public"]["Tables"]["strava_activities"]["Update"] & {
      weather: RegistroClimaActividad;
    };
    const patch: UpdateConClima = { weather: registro };

    // `.select("id")` es deliberado, no cosmético: cuando RLS o un grant de
    // columna dejan un UPDATE en 0 filas, PostgREST responde 204 SIN error
    // (ver la cabecera de `manuallyPairActivity` en
    // `app/(app)/strava/pair-actions.ts`, y la migración
    // `20260802140000_strava_activities_athlete_writes.sql` que documenta el
    // mismo fallo mudo para `tss`/`if_factor`). Contar filas tocadas es lo
    // único que distingue "se guardó" de "PostgREST dijo que sí pero no tocó
    // nada".
    const { data: tocado, error } = await supabase
      .from("strava_activities")
      .update(patch as unknown as Database["public"]["Tables"]["strava_activities"]["Update"])
      .eq("id", actividad.id)
      .eq("athlete_id", actividad.athleteId)
      .select("id");

    if (error) {
      console.warn(
        `[weather-capture] no se pudo persistir el clima de la actividad ${actividad.id} (el emparejamiento sigue OK):`,
        error.message,
      );
      return { estado: "fallo", motivo: error.message };
    }

    if ((tocado?.length ?? 0) === 0) {
      console.warn(
        `[weather-capture] el UPDATE de clima no tocó ninguna fila (actividad ${actividad.id}, atleta ${actividad.athleteId}). ` +
          "Sin error de PostgREST: o la actividad no es de este atleta, o falta el grant de columna " +
          "`weather` sobre `strava_activities` (ver 20260815120000_strava_activities_weather.sql).",
      );
      return {
        estado: "fallo",
        motivo: "no se encontró la actividad de este atleta al guardar el clima",
      };
    }

    return { estado: "capturado" };
  } catch (e) {
    // Red de seguridad final: nada de lo anterior debería llegar aquí (cada
    // paso ya atrapa lo suyo), pero si algo inesperado se cuela, tampoco debe
    // tumbar al llamador.
    console.warn(
      `[weather-capture] excepción inesperada capturando el clima de la actividad ${actividad.id} (el emparejamiento sigue OK):`,
      e,
    );
    return { estado: "fallo", motivo: mensajeError(e) };
  }
}
