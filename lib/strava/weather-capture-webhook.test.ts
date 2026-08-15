import { describe, it, expect, vi } from "vitest";

import {
  capturarClimaDeActividadWebhook,
  type ActividadWebhookParaCapturaClima,
} from "./weather-capture-webhook";
import type { DependenciasClima } from "./weather-capture";
import type { WebhookClient } from "@/lib/supabase/webhook";

/**
 * Tests de `capturarClimaDeActividadWebhook`.
 *
 * Mismo criterio de dobles de prueba que `weather-capture.test.ts`: las
 * dependencias de `lib/meteo/` se inyectan, y aquí además se dobla el
 * `WebhookClient` (solo la forma `{ supabase: { rpc }, secret }` que usa este
 * módulo) en vez de un `SupabaseClient` con `.from()`, porque este camino
 * escribe por RPC (`anon` no tiene grants directos sobre `strava_activities`).
 */

// Caso conocido de la especificación de Google para el punto de ruta:
// "_p~iF~ps|U..." decodifica a (38.5, -120.2) como primer punto.
const POLILINEA_SPEC_GOOGLE = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";

function actividad(
  overrides: Partial<ActividadWebhookParaCapturaClima> = {},
): ActividadWebhookParaCapturaClima {
  return {
    id: 42,
    mapPolyline: POLILINEA_SPEC_GOOGLE,
    startDateLocal: "2026-08-10T07:30:00",
    ...overrides,
  };
}

const CONDICION_FAKE = {
  temperaturaC: 24.3,
  humedadPct: 55,
  puntoRocioC: 15,
  vientoKmh: 10,
  vientoDirGrados: 180,
  rachaKmh: 18,
  radiacionGlobalWm2: 400,
  radiacionDirectaWm2: 300,
  radiacionDifusaWm2: 100,
  presionHpa: 1013,
  nubosidadPct: 20,
  capturadoEn: "2026-08-10T07:30:00Z",
  modelo: "test-model",
};

const WBGT_FAKE = {
  wbgtC: 22.1,
  metodo: "liljegren" as const,
  confianza: "alta" as const,
  motivoConfianza: null,
};

/** Doble de prueba con éxito por defecto; cada test sobreescribe lo que necesite. */
function depsOk(overrides: Partial<DependenciasClima> = {}): DependenciasClima {
  return {
    obtenerCondicionEn: vi.fn(async () => ({ ok: true as const, condicion: CONDICION_FAKE })),
    calcularWbgt: vi.fn(() => WBGT_FAKE),
    ...overrides,
  };
}

interface RpcCall {
  fn: string;
  args: Record<string, unknown>;
}

/**
 * Doble de prueba del `WebhookClient`: solo `rpc`, que es lo único que usa
 * este módulo. `respuestas` es una cola — la primera llamada a `rpc()`
 * consume la primera respuesta, la segunda la segunda, etc. (aquí:
 * lectura de `strava_webhook_activity_weather` primero, escritura de
 * `strava_webhook_update_weather` después).
 */
function makeWebhookClient(respuestas: Array<{ data: unknown; error: unknown }>): {
  client: WebhookClient;
  llamadas: RpcCall[];
} {
  const llamadas: RpcCall[] = [];
  let i = 0;
  const rpc = vi.fn(async (fn: string, args: Record<string, unknown>) => {
    llamadas.push({ fn, args });
    const respuesta = respuestas[i] ?? { data: null, error: null };
    i += 1;
    return respuesta;
  });
  const client = { supabase: { rpc }, secret: "el-secreto" } as unknown as WebhookClient;
  return { client, llamadas };
}

describe("capturarClimaDeActividadWebhook — sin ruta", () => {
  it("no llama a ninguna RPC ni a la meteo si la actividad no tiene polilínea (rodillo, piscina)", async () => {
    const deps = depsOk();
    const { client, llamadas } = makeWebhookClient([]);

    const resultado = await capturarClimaDeActividadWebhook(
      client,
      12345,
      actividad({ mapPolyline: null }),
      deps,
    );

    expect(resultado).toEqual({ estado: "sin_ruta" });
    expect(deps.obtenerCondicionEn).not.toHaveBeenCalled();
    expect(llamadas).toHaveLength(0);
  });
});

describe("capturarClimaDeActividadWebhook — idempotencia", () => {
  it("no vuelve a pedir clima si la lectura previa dice que ya lo tenía", async () => {
    const deps = depsOk();
    const { client, llamadas } = makeWebhookClient([
      { data: { condicion: {} }, error: null }, // strava_webhook_activity_weather: ya tiene algo
    ]);

    const resultado = await capturarClimaDeActividadWebhook(client, 12345, actividad(), deps);

    expect(resultado).toEqual({ estado: "ya_tenia" });
    expect(deps.obtenerCondicionEn).not.toHaveBeenCalled();
    // Solo la lectura, nunca la escritura.
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].fn).toBe("strava_webhook_activity_weather");
  });

  it("la lectura previa pasa owner_id y activity_id, no el athlete_id interno (el webhook no lo conoce sin resolverlo)", async () => {
    const deps = depsOk();
    const { client, llamadas } = makeWebhookClient([
      { data: { condicion: {} }, error: null },
    ]);

    await capturarClimaDeActividadWebhook(client, 999, actividad({ id: 77 }), deps);

    expect(llamadas[0].args).toMatchObject({
      p_secret: "el-secreto",
      p_owner_id: 999,
      p_activity_id: 77,
    });
  });
});

describe("capturarClimaDeActividadWebhook — camino de fallo NUNCA lanza", () => {
  it("error de PostgREST leyendo el clima previo se convierte en 'fallo', no en throw", async () => {
    const deps = depsOk();
    const { client } = makeWebhookClient([
      { data: null, error: { message: "permission denied" } },
    ]);

    const resultado = await capturarClimaDeActividadWebhook(client, 12345, actividad(), deps);
    expect(resultado).toEqual({ estado: "fallo", motivo: "permission denied" });
    expect(deps.obtenerCondicionEn).not.toHaveBeenCalled();
  });

  it("obtenerCondicionEn que lanza excepción se convierte en 'fallo', no en throw", async () => {
    const deps = depsOk({
      obtenerCondicionEn: vi.fn(async () => {
        throw new Error("red caída");
      }),
    });
    const { client } = makeWebhookClient([{ data: null, error: null }]);

    await expect(
      capturarClimaDeActividadWebhook(client, 12345, actividad(), deps),
    ).resolves.toEqual({ estado: "fallo", motivo: "red caída" });
  });

  it("obtenerCondicionEn que responde ok:false se convierte en 'fallo' con el motivo de la respuesta", async () => {
    const deps = depsOk({
      obtenerCondicionEn: vi.fn(async () => ({ ok: false as const, error: "cuota agotada" })),
    });
    const { client } = makeWebhookClient([{ data: null, error: null }]);

    const resultado = await capturarClimaDeActividadWebhook(client, 12345, actividad(), deps);
    expect(resultado).toEqual({ estado: "fallo", motivo: "cuota agotada" });
  });

  it("respuesta ok:true con condicion null es 'sin_condicion', DISTINTO de 'fallo'", async () => {
    const deps = depsOk({
      obtenerCondicionEn: vi.fn(async () => ({ ok: true as const, condicion: null })),
    });
    const { client } = makeWebhookClient([{ data: null, error: null }]);

    const resultado = await capturarClimaDeActividadWebhook(client, 12345, actividad(), deps);
    expect(resultado).toEqual({ estado: "sin_condicion" });
  });

  it("calcularWbgt que lanza excepción se convierte en 'fallo', no en throw", async () => {
    const deps = depsOk({
      calcularWbgt: vi.fn(() => {
        throw new Error("latitud fuera de rango");
      }),
    });
    const { client } = makeWebhookClient([{ data: null, error: null }]);

    const resultado = await capturarClimaDeActividadWebhook(client, 12345, actividad(), deps);
    expect(resultado).toEqual({ estado: "fallo", motivo: "latitud fuera de rango" });
  });

  it("error de PostgREST al escribir el clima (RPC strava_webhook_update_weather) se convierte en 'fallo', no en throw", async () => {
    const deps = depsOk();
    const { client } = makeWebhookClient([
      { data: null, error: null }, // lectura: sin clima previo
      { data: null, error: { message: "strava webhook: unauthorized" } }, // escritura falla
    ]);

    const resultado = await capturarClimaDeActividadWebhook(client, 12345, actividad(), deps);
    expect(resultado).toEqual({ estado: "fallo", motivo: "strava webhook: unauthorized" });
  });

  it("la RPC de escritura devolviendo 0 filas (carrera benigna o actividad ajena) es 'fallo', no éxito silencioso", async () => {
    const deps = depsOk();
    const { client } = makeWebhookClient([
      { data: null, error: null }, // lectura: sin clima previo
      { data: 0, error: null }, // escritura: 0 filas tocadas
    ]);

    const resultado = await capturarClimaDeActividadWebhook(client, 12345, actividad(), deps);
    expect(resultado.estado).toBe("fallo");
  });
});

describe("capturarClimaDeActividadWebhook — camino feliz", () => {
  it("lee, captura, calcula WBGT y persiste por RPC con la coordenada redondeada", async () => {
    const deps = depsOk();
    const { client, llamadas } = makeWebhookClient([
      { data: null, error: null }, // lectura: sin clima previo
      { data: 1, error: null }, // escritura: 1 fila tocada
    ]);

    const resultado = await capturarClimaDeActividadWebhook(client, 12345, actividad(), deps);

    expect(resultado).toEqual({ estado: "capturado" });

    // El punto de la especificación de Google (38.5, -120.2) ya viene con 2
    // decimales exactos — confirma que no se manda nada más preciso.
    expect(deps.obtenerCondicionEn).toHaveBeenCalledWith(38.5, -120.2, "2026-08-10T07:30:00");
    expect(deps.calcularWbgt).toHaveBeenCalledWith(
      CONDICION_FAKE,
      38.5,
      -120.2,
      "2026-08-10T07:30:00",
    );

    expect(llamadas).toHaveLength(2);
    expect(llamadas[0].fn).toBe("strava_webhook_activity_weather");
    expect(llamadas[1].fn).toBe("strava_webhook_update_weather");
    expect(llamadas[1].args).toEqual({
      p_secret: "el-secreto",
      p_owner_id: 12345,
      p_activity_id: 42,
      p_weather: {
        version: 1,
        condicion: CONDICION_FAKE,
        wbgt: WBGT_FAKE,
        coordenadaCapturada: { lat: 38.5, lon: -120.2 },
        instanteConsultadoIso: "2026-08-10T07:30:00",
      },
    });
  });
});
