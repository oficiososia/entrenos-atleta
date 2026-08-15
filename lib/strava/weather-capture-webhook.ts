import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/lib/database.types";
import type { ResultadoWbgt } from "@/lib/meteo/wbgt";
import type { WebhookClient } from "@/lib/supabase/webhook";
import type {
  DependenciasClima,
  RegistroClimaActividad,
  ResultadoCaptura,
} from "./weather-capture";
import { primerPuntoDeRuta } from "./weather-geo";

/**
 * Variante de `capturarClimaDeActividad` (`./weather-capture.ts`) para el
 * camino AUTOMÁTICO del webhook de Strava.
 *
 * ---------------------------------------------------------------------------
 * POR QUÉ NO SE REUTILIZA `capturarClimaDeActividad` TAL CUAL
 * ---------------------------------------------------------------------------
 * Esa función persiste con `supabase.from("strava_activities").update(...)`,
 * que exige pasar RLS bajo una sesión `authenticated` (el sync manual la
 * tiene: corre con la sesión del propio atleta). El webhook llega SIN sesión
 * — corre como `anon`, y `anon` no tiene NINGÚN grant sobre
 * `strava_activities` (ver la cabecera de
 * `20260731120000_strava_webhook_rpcs.sql`) — así que aquí la escritura tiene
 * que pasar por una RPC `security definer` nueva
 * (`strava_webhook_update_weather`, migración
 * `20260815130000_strava_webhook_weather_rpc.sql`), igual que el resto de la
 * escritura del webhook (`strava_webhook_upsert_activity`, etc.).
 *
 * Segunda diferencia, más sutil, sobre la IDEMPOTENCIA: `capturarClimaDeActividad`
 * recibe el valor ACTUAL de `weather` como argumento (`weatherActual`) porque
 * quien la llama ya tiene la fila en memoria (el sync manual la acaba de
 * leer). El webhook no tiene esa fila a mano — el `strava_webhook_upsert_activity`
 * que lo precede es `security definer` y no devuelve nada — así que aquí la
 * idempotencia se resuelve con una RPC de LECTURA dedicada
 * (`strava_webhook_activity_weather`), simétrica a como ya se resuelve el
 * dedup de 60s con `strava_webhook_activity_fetched_at`
 * (ver `wasSyncedRecently` en `./webhook.ts`). Y la escritura repite el mismo
 * guardado (`where weather is null`) dentro de la propia RPC, así que dos
 * eventos casi simultáneos para la misma actividad no pueden pisarse aunque
 * ambos pasen la lectura antes de que el otro escriba.
 *
 * Todo lo demás — el contrato `DependenciasClima` inyectado, la forma del
 * registro (`RegistroClimaActividad`), los estados de `ResultadoCaptura`, y
 * la regla de oro "esto NUNCA puede tumbar al llamador" — se REUTILIZA tal
 * cual importando los tipos de `./weather-capture`, no se duplica.
 *
 * ---------------------------------------------------------------------------
 * ESTA FUNCIÓN NUNCA PUEDE TUMBAR EL WEBHOOK
 * ---------------------------------------------------------------------------
 * Más crítico aquí que en el sync manual: si Strava no recibe un 200 rápido
 * al evento, reintenta, y si los reintentos siguen fallando acaba
 * DESACTIVANDO la suscripción entera — perder el clima de una actividad es
 * un detalle menor comparado con perder el emparejamiento automático de
 * TODAS. Cualquier fallo —red, parseo, RPC— se atrapa aquí, se registra con
 * `console.warn` y se devuelve como `ResultadoCaptura`, nunca como excepción.
 *
 * ---------------------------------------------------------------------------
 * COSTE
 * ---------------------------------------------------------------------------
 * Una consulta a Open-Meteo por actividad que llega con polilínea y sin
 * clima previo (la inmensa mayoría de las que pasan por aquí, ya que este
 * módulo solo actúa tras un `create`/`update` real). El plan gratuito permite
 * 10.000 llamadas/día (`open-meteo.com/en/pricing`) — muy por encima de lo
 * que puede generar el volumen de actividades de esta app hoy. Si el volumen
 * creciera mucho, el sitio a mirar primero es la ventana de dedup de 60s de
 * `wasSyncedRecently`, que ya evita reprocesar reintentos/eventos duplicados
 * antes de llegar aquí.
 */

/** Lo mínimo que hace falta de la actividad recién sincronizada por el webhook. */
export interface ActividadWebhookParaCapturaClima {
  id: number;
  /** `map_polyline` tal cual llegó de Strava en ESTE evento (detalle, no lista). */
  mapPolyline: string | null;
  /** `start_date_local` tal cual llegó de Strava en ESTE evento. */
  startDateLocal: string;
}

/**
 * `database.types.ts` todavía no conoce las RPCs `strava_webhook_activity_weather`
 * / `strava_webhook_update_weather` — se regeneran (`supabase gen types`)
 * cuando la migración `20260815130000_strava_webhook_weather_rpc.sql` se
 * aplique de verdad (esta tarea la deja sin aplicar a propósito, igual que
 * `20260815120000_strava_activities_weather.sql`). Mismo criterio que el `as`
 * acotado de `weather-capture.ts` para la columna `weather`: esta extensión
 * de tipo vive SOLO en este fichero, no se filtra a nada más, y se retira sin
 * más que volver a generar `database.types.ts`.
 */
type DatabaseConWeatherRpc = Database & {
  public: Database["public"] & {
    Functions: Database["public"]["Functions"] & {
      strava_webhook_activity_weather: {
        Args: { p_secret: string; p_owner_id: number; p_activity_id: number };
        Returns: Json | null;
      };
      strava_webhook_update_weather: {
        Args: {
          p_secret: string;
          p_owner_id: number;
          p_activity_id: number;
          p_weather: Json;
        };
        Returns: number;
      };
    };
  };
};

function mensajeError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Punto de entrada para el webhook. Nunca lanza — ver la cabecera del
 * fichero. Se llama justo después de `strava_webhook_upsert_activity` (una
 * vez que existe `map_polyline` en BD: sin ella no hay coordenada que
 * consultar).
 */
export async function capturarClimaDeActividadWebhook(
  { supabase, secret }: WebhookClient,
  ownerId: number,
  actividad: ActividadWebhookParaCapturaClima,
  deps: DependenciasClima,
): Promise<ResultadoCaptura> {
  // Único cast del fichero, acotado a esta llamada — ver el porqué en el
  // comentario de `DatabaseConWeatherRpc` arriba.
  const rpc = supabase as unknown as SupabaseClient<DatabaseConWeatherRpc>;

  try {
    const punto = primerPuntoDeRuta(actividad.mapPolyline);
    if (!punto) {
      // Rodillo, piscina, cualquier sesión sin GPS: no hay sitio que
      // consultar. Se comprueba ANTES que la idempotencia a propósito — es
      // gratis (sin red ni BD) y descarta la mayoría de actividades sin
      // gastar ni una llamada RPC.
      return { estado: "sin_ruta" };
    }

    // IDEMPOTENCIA: ¿esta actividad YA tiene clima? A diferencia del sync
    // manual (que ya trae la fila en memoria), aquí hace falta una lectura
    // dedicada — ver la cabecera del fichero.
    let weatherActual: Json | null;
    try {
      const { data, error } = await rpc.rpc("strava_webhook_activity_weather", {
        p_secret: secret,
        p_owner_id: ownerId,
        p_activity_id: actividad.id,
      });
      if (error) {
        console.warn(
          `[weather-capture-webhook] no se pudo comprobar el clima previo de la actividad ${actividad.id} (el webhook sigue OK):`,
          error.message,
        );
        return { estado: "fallo", motivo: error.message };
      }
      weatherActual = data;
    } catch (e) {
      console.warn(
        `[weather-capture-webhook] excepción comprobando el clima previo de la actividad ${actividad.id} (el webhook sigue OK):`,
        e,
      );
      return { estado: "fallo", motivo: mensajeError(e) };
    }

    if (weatherActual !== null && weatherActual !== undefined) {
      return { estado: "ya_tenia" };
    }

    let respuesta: Awaited<ReturnType<DependenciasClima["obtenerCondicionEn"]>>;
    try {
      respuesta = await deps.obtenerCondicionEn(punto.lat, punto.lon, actividad.startDateLocal);
    } catch (e) {
      console.warn(
        `[weather-capture-webhook] obtenerCondicionEn lanzó una excepción para la actividad ${actividad.id} (el webhook sigue OK):`,
        e,
      );
      return { estado: "fallo", motivo: mensajeError(e) };
    }

    if (!respuesta.ok) {
      console.warn(
        `[weather-capture-webhook] fallo consultando el clima de la actividad ${actividad.id} (el webhook sigue OK): ${respuesta.error}`,
      );
      return { estado: "fallo", motivo: respuesta.error };
    }

    if (respuesta.condicion === null) {
      // Consulta OK, pero sin dato para ese punto/instante — DISTINTO de
      // fallo (ver `ResultadoCaptura` en `./weather-capture.ts`).
      return { estado: "sin_condicion" };
    }

    const condicion = respuesta.condicion;

    let wbgt: ResultadoWbgt;
    try {
      wbgt = deps.calcularWbgt(condicion, punto.lat, punto.lon, actividad.startDateLocal);
    } catch (e) {
      console.warn(
        `[weather-capture-webhook] calcularWbgt lanzó una excepción para la actividad ${actividad.id} (el webhook sigue OK):`,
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

    try {
      const { data: filas, error } = await rpc.rpc("strava_webhook_update_weather", {
        p_secret: secret,
        p_owner_id: ownerId,
        p_activity_id: actividad.id,
        p_weather: registro as unknown as Json,
      });
      if (error) {
        console.warn(
          `[weather-capture-webhook] no se pudo persistir el clima de la actividad ${actividad.id} (el webhook sigue OK):`,
          error.message,
        );
        return { estado: "fallo", motivo: error.message };
      }
      if (!filas) {
        // 0 filas: o ya lo capturó otro evento entre la lectura y esta
        // escritura (carrera benigna — ver el `where weather is null` de la
        // RPC), o la actividad no es de este owner. Ninguno de los dos es
        // "éxito silencioso": se registra igual que el 204-sin-error que
        // documenta `weather-capture.ts` para el sync manual.
        console.warn(
          `[weather-capture-webhook] el UPDATE de clima no tocó ninguna fila (actividad ${actividad.id}, owner ${ownerId}). ` +
            "O ya tenía clima (carrera benigna con otro evento), o la actividad no es de este owner.",
        );
        return {
          estado: "fallo",
          motivo: "no se escribió el clima (ya lo tenía, o la actividad no es de este owner)",
        };
      }
      return { estado: "capturado" };
    } catch (e) {
      console.warn(
        `[weather-capture-webhook] excepción persistiendo el clima de la actividad ${actividad.id} (el webhook sigue OK):`,
        e,
      );
      return { estado: "fallo", motivo: mensajeError(e) };
    }
  } catch (e) {
    // Red de seguridad final: nada de lo anterior debería llegar aquí, pero
    // si algo inesperado se cuela, tampoco debe tumbar el webhook.
    console.warn(
      `[weather-capture-webhook] excepción inesperada capturando el clima de la actividad ${actividad.id} (el webhook sigue OK):`,
      e,
    );
    return { estado: "fallo", motivo: mensajeError(e) };
  }
}
