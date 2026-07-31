import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Tests del webhook de Strava: guard de propietario e idempotencia del re-fetch.
 *
 * Contexto de seguridad: Strava no firma los eventos y los object_id/owner_id
 * son enumerables, así que la defensa contra eventos forjados es AUTORIZAR cada
 * acción contra la conexión del owner.
 *
 * Desde que el webhook dejó el service role, ese guard ya NO vive en este
 * fichero sino dentro de las RPCs `strava_webhook_*` (security definer), que
 * derivan el `athlete_id` del `owner_id`. Por eso los tests cambiaron de forma:
 * antes comprobaban que el `.delete()` llevaba dos `.eq()`; ahora comprueban la
 * propiedad que hace ese guard inevitable —que NINGUNA llamada puede elegir el
 * atleta— y que el webhook respeta la respuesta de la RPC.
 *
 * Todo lo que tocaría red o entorno (oauth, next/cache, cached-queries) va
 * mockeado, y el cliente de Supabase se reduce a un `rpc()` programable.
 */

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/lib/supabase/webhook", () => ({ createWebhookClient: vi.fn() }));
vi.mock("@/lib/strava/oauth", () => ({
  refreshToken: vi.fn(),
  STRAVA_API_BASE: "https://www.strava.com/api/v3",
}));
vi.mock("@/lib/strava/cached-queries", () => ({
  stravaAthleteTag: (id: string) => `strava:athlete:${id}`,
}));

import { handleStravaEvent, type StravaWebhookEvent } from "@/lib/strava/webhook";
import { createWebhookClient } from "@/lib/supabase/webhook";
import { refreshToken } from "@/lib/strava/oauth";
import { revalidateTag } from "next/cache";

/* -------------------------------------------------------------------------- */
/* Mock del cliente: sólo `rpc()`                                             */
/* -------------------------------------------------------------------------- */

const SECRET = "secreto-de-pruebas-con-longitud-suficiente";

type RpcResult = { data?: unknown; error?: unknown };

/**
 * Devuelve un cliente cuyo `rpc(fn, args)` resuelve según `results[fn]`.
 * Una función no declarada explota: así un cambio que llame a una RPC nueva
 * (o que se salte una) no pasa desapercibido.
 */
function makeClient(results: Record<string, RpcResult>) {
  const rpc = vi.fn(async (fn: string) => {
    const r = results[fn];
    if (!r) throw new Error(`RPC inesperada en el mock: ${fn}`);
    return { data: r.data ?? null, error: r.error ?? null };
  });
  return { supabase: { rpc }, secret: SECRET };
}

function install(results: Record<string, RpcResult>) {
  const client = makeClient(results);
  vi.mocked(createWebhookClient).mockReturnValue(
    client as unknown as ReturnType<typeof createWebhookClient>,
  );
  return client;
}

/** Llamadas hechas a una RPC concreta, con sus argumentos. */
function callsTo(
  client: ReturnType<typeof makeClient>,
  fn: string,
): Record<string, unknown>[] {
  return client.supabase.rpc.mock.calls
    .filter((c: unknown[]) => c[0] === fn)
    .map((c: unknown[]) => (c[1] ?? {}) as Record<string, unknown>);
}

const baseDeleteEvent: StravaWebhookEvent = {
  aspect_type: "delete",
  event_time: 1_700_000_000,
  object_id: 987_654_321,
  object_type: "activity",
  owner_id: 424_242,
  subscription_id: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/* -------------------------------------------------------------------------- */
/* Invariante estructural: nadie puede elegir el atleta ni saltarse el secreto */
/* -------------------------------------------------------------------------- */

describe("handleStravaEvent — contrato de las RPCs", () => {
  it("ninguna llamada manda un athlete_id: siempre se deriva del owner_id", async () => {
    const client = install({
      strava_webhook_resolve_athlete: { data: "athlete-A" },
      strava_webhook_delete_activity: { data: 1 },
    });

    await handleStravaEvent(baseDeleteEvent);

    const args = client.supabase.rpc.mock.calls.map(
      (c: unknown[]) => (c[1] ?? {}) as Record<string, unknown>,
    );
    expect(args.length).toBeGreaterThan(0);
    for (const a of args) {
      // El atleta interno nunca viaja como argumento — si viajase, un evento
      // forjado podría apuntar a la cuenta de otro.
      expect(Object.keys(a)).not.toContain("p_athlete_id");
      // Y toda RPC va autorizada con el secreto de servidor.
      expect(a.p_secret).toBe(SECRET);
      expect(a.p_owner_id).toBe(baseDeleteEvent.owner_id);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* Guard: borrado de actividad ajena NO procede                               */
/* -------------------------------------------------------------------------- */

describe("handleStravaEvent — guard de propietario en delete", () => {
  it("owner SIN conexión: no se intenta borrar la actividad en absoluto", async () => {
    const client = install({
      strava_webhook_resolve_athlete: { data: null },
    });

    await handleStravaEvent(baseDeleteEvent);

    // Se resolvió la conexión del owner...
    expect(callsTo(client, "strava_webhook_resolve_athlete")).toHaveLength(1);
    // ...y al no existir, NUNCA se llama al borrado ni se revalida.
    expect(callsTo(client, "strava_webhook_delete_activity")).toHaveLength(0);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("owner conectado pero id ajeno (0 filas): no revalida", async () => {
    const client = install({
      strava_webhook_resolve_athlete: { data: "athlete-A" },
      strava_webhook_delete_activity: { data: 0 },
    });

    await handleStravaEvent({ ...baseDeleteEvent, owner_id: 555 });

    // El borrado se pide acotado al owner del evento y a esa actividad.
    expect(callsTo(client, "strava_webhook_delete_activity")).toEqual([
      {
        p_secret: SECRET,
        p_owner_id: 555,
        p_activity_id: baseDeleteEvent.object_id,
      },
    ]);
    // 0 filas → la actividad no era del owner → no se revalida caché.
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("delete legítimo (1 fila): borra y revalida", async () => {
    install({
      strava_webhook_resolve_athlete: { data: "athlete-A" },
      strava_webhook_delete_activity: { data: 1 },
    });

    await handleStravaEvent({ ...baseDeleteEvent, owner_id: 555, object_id: 999 });

    expect(revalidateTag).toHaveBeenCalledWith("strava:athlete:athlete-A", "max");
  });
});

/* -------------------------------------------------------------------------- */
/* Desautorización (athlete.update con authorized=false)                      */
/* -------------------------------------------------------------------------- */

const deauthEvent: StravaWebhookEvent = {
  aspect_type: "update",
  event_time: 1_700_000_000,
  object_id: 424_242,
  object_type: "athlete",
  owner_id: 424_242,
  subscription_id: 1,
  updates: { authorized: "false" },
};

describe("handleStravaEvent — desautorización", () => {
  it("sin conexión para ese owner: no revalida nada", async () => {
    install({ strava_webhook_delete_connection: { data: null } });

    await handleStravaEvent(deauthEvent);

    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("con conexión: borra y revalida el atleta que devuelve la RPC", async () => {
    const client = install({
      strava_webhook_delete_connection: { data: "athlete-A" },
    });

    await handleStravaEvent(deauthEvent);

    expect(callsTo(client, "strava_webhook_delete_connection")).toEqual([
      { p_secret: SECRET, p_owner_id: deauthEvent.owner_id },
    ]);
    expect(revalidateTag).toHaveBeenCalledWith("strava:athlete:athlete-A", "max");
  });
});

/* -------------------------------------------------------------------------- */
/* Idempotencia del re-fetch en create|update                                 */
/* -------------------------------------------------------------------------- */

/**
 * Sincronizar cuesta 3 llamadas a Strava (detail + zones + streams) sobre un
 * límite de 200/15min. Un evento duplicado (reintento de Strava o uno de los
 * "varios eventos por guardado") no debe volver a pagarlas. La prueba de que se
 * omitió es que NO se toca la red: espiamos `fetch`.
 */
const baseCreateEvent: StravaWebhookEvent = {
  aspect_type: "create",
  event_time: 0, // lo fija cada test
  object_id: 111_222_333,
  object_type: "activity",
  owner_id: 424_242,
  subscription_id: 1,
};

/** Conexión con token aún válido → `ensureFreshToken` no debe refrescar. */
function freshConnRow() {
  return {
    athlete_id: "athlete-A",
    strava_athlete_id: 424_242,
    access_token: "tok",
    refresh_token: "ref",
    expires_at: new Date(Date.now() + 3_600_000).toISOString(),
  };
}

function jsonRes(body: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => body,
    text: async () => "",
  } as unknown as Response;
}

/** Mock de la API de Strava: detail + zones + streams, todos válidos. */
function stubStravaFetch() {
  const fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
    if (url.includes("/zones")) return jsonRes([]);
    if (url.includes("/streams")) return jsonRes({});
    return jsonRes({
      id: baseCreateEvent.object_id,
      start_date: "2026-07-24T06:00:00Z",
      start_date_local: "2026-07-24T08:00:00",
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** RPCs necesarias para un sync completo, con `fetched_at` parametrizable. */
function syncResults(fetchedAt: string | null): Record<string, RpcResult> {
  return {
    strava_webhook_get_connection: { data: [freshConnRow()] },
    strava_webhook_activity_fetched_at: { data: fetchedAt },
    strava_webhook_upsert_activity: { data: null },
    strava_webhook_upsert_activity_details: { data: null },
  };
}

describe("handleStravaEvent — idempotencia del re-fetch (create|update)", () => {
  it("evento duplicado dentro de la ventana: NO re-sincroniza (0 llamadas a Strava)", async () => {
    // Sincronizada hace 5s; el evento se generó hace 20s → nuestra foto ya es
    // posterior al evento ⇒ es un reintento / duplicado del mismo guardado.
    const client = install(
      syncResults(new Date(Date.now() - 5_000).toISOString()),
    );
    const fetchMock = stubStravaFetch();

    await handleStravaEvent({
      ...baseCreateEvent,
      event_time: Math.floor((Date.now() - 20_000) / 1000),
    });

    // Se consultó `fetched_at` acotado al owner y a la actividad...
    expect(callsTo(client, "strava_webhook_activity_fetched_at")).toEqual([
      {
        p_secret: SECRET,
        p_owner_id: baseCreateEvent.owner_id,
        p_activity_id: baseCreateEvent.object_id,
      },
    ]);
    // ...y se cortó ANTES de gastar nada: ni red, ni escritura, ni revalidación.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refreshToken).not.toHaveBeenCalled();
    expect(callsTo(client, "strava_webhook_upsert_activity")).toHaveLength(0);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("edición legítima posterior (event_time > fetched_at): SÍ sincroniza aunque esté dentro de la ventana", async () => {
    const client = install(
      syncResults(new Date(Date.now() - 5_000).toISOString()),
    );
    const fetchMock = stubStravaFetch();

    // El atleta edita AHORA: event_time posterior a nuestro último fetch.
    await handleStravaEvent({
      ...baseCreateEvent,
      aspect_type: "update",
      event_time: Math.floor(Date.now() / 1000) + 1,
      updates: { title: "Nuevo titulo" },
    });

    // No se descarta: se baja el detalle y se persiste.
    expect(fetchMock).toHaveBeenCalled();
    expect(callsTo(client, "strava_webhook_upsert_activity")).toHaveLength(1);
    expect(
      callsTo(client, "strava_webhook_upsert_activity_details"),
    ).toHaveLength(1);
    expect(revalidateTag).toHaveBeenCalledWith("strava:athlete:athlete-A", "max");
  });

  it("pasada la ventana: SÍ re-sincroniza aunque el evento sea viejo", async () => {
    // Sincronizada hace 10 min → fuera de la ventana de 60s.
    const client = install(
      syncResults(new Date(Date.now() - 600_000).toISOString()),
    );
    const fetchMock = stubStravaFetch();

    await handleStravaEvent({
      ...baseCreateEvent,
      event_time: Math.floor((Date.now() - 700_000) / 1000),
    });

    expect(fetchMock).toHaveBeenCalled();
    expect(callsTo(client, "strava_webhook_upsert_activity")).toHaveLength(1);
  });

  it("actividad nunca vista: no hay dedup posible, sincroniza", async () => {
    const client = install(syncResults(null));
    const fetchMock = stubStravaFetch();

    await handleStravaEvent({
      ...baseCreateEvent,
      event_time: Math.floor(Date.now() / 1000),
    });

    expect(fetchMock).toHaveBeenCalled();
    expect(callsTo(client, "strava_webhook_upsert_activity")).toHaveLength(1);
  });

  it("el upsert manda el owner_id de la conexión, no uno del evento", async () => {
    const client = install(syncResults(null));
    stubStravaFetch();

    // Evento cuyo owner_id coincide con la conexión (es el único caso posible:
    // la conexión se busca por ese mismo owner_id).
    await handleStravaEvent({
      ...baseCreateEvent,
      event_time: Math.floor(Date.now() / 1000),
    });

    const [args] = callsTo(client, "strava_webhook_upsert_activity");
    expect(args.p_owner_id).toBe(freshConnRow().strava_athlete_id);
    expect(args.p_id).toBe(baseCreateEvent.object_id);
    expect(args.p_secret).toBe(SECRET);
  });
});
