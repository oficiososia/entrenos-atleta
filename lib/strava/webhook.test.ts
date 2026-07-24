import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Tests del GUARD de propietario del webhook de Strava (fix P0/G07).
 *
 * Strava no firma los eventos y los object_id/owner_id son enumerables, así que
 * la defensa contra eventos forjados es AUTORIZAR cada acción destructiva contra
 * la conexión del owner. Aquí probamos que un `delete` forjado sobre una
 * actividad ajena NO borra nada.
 *
 * Mock ligero del cliente admin de Supabase: un builder encadenable
 * (`from().select().eq().maybeSingle()` y `from().delete().eq().eq()`) que además
 * es "thenable" para poder `await` la cadena de delete. Todo lo que tocaría red o
 * entorno (oauth, next/cache, cached-queries) va mockeado.
 */

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/strava/oauth", () => ({
  refreshToken: vi.fn(),
  STRAVA_API_BASE: "https://www.strava.com/api/v3",
}));
vi.mock("@/lib/strava/cached-queries", () => ({
  stravaAthleteTag: (id: string) => `strava:athlete:${id}`,
}));

import { handleStravaEvent, type StravaWebhookEvent } from "@/lib/strava/webhook";
import { createAdminClient } from "@/lib/supabase/admin";
import { refreshToken } from "@/lib/strava/oauth";
import { revalidateTag } from "next/cache";

/* -------------------------------------------------------------------------- */
/* Mock del query-builder de Supabase                                         */
/* -------------------------------------------------------------------------- */

interface BuilderConfig {
  /** Resultado de `.maybeSingle()` (para resolver la conexión del owner). */
  maybeSingle?: { data: unknown; error: unknown };
  /** Resultado al `await` la cadena (delete/update con `{ count }`). */
  terminal?: { error: unknown; count?: number };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function makeBuilder(cfg: BuilderConfig) {
  const b: any = {};
  b.select = vi.fn(() => b);
  b.delete = vi.fn(() => b);
  b.update = vi.fn(() => b);
  b.upsert = vi.fn(() => b);
  b.eq = vi.fn(() => b);
  b.maybeSingle = vi.fn(() =>
    Promise.resolve(cfg.maybeSingle ?? { data: null, error: null }),
  );
  // Thenable: `await from(...).delete().eq().eq()` resuelve el terminal.
  b.then = (onF: (v: unknown) => unknown, onR?: (e: unknown) => unknown) =>
    Promise.resolve(cfg.terminal ?? { error: null, count: 0 }).then(onF, onR);
  return b;
}

function makeClient(tables: Record<string, ReturnType<typeof makeBuilder>>) {
  return {
    from: vi.fn((table: string) => {
      const t = tables[table];
      if (!t) throw new Error(`tabla inesperada en el mock: ${table}`);
      return t;
    }),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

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
/* Guard: borrado de actividad ajena NO procede                               */
/* -------------------------------------------------------------------------- */

describe("handleStravaEvent — guard de propietario en delete", () => {
  it("owner SIN conexión: no se intenta borrar la actividad en absoluto", async () => {
    const connections = makeBuilder({ maybeSingle: { data: null, error: null } });
    const activities = makeBuilder({ terminal: { error: null, count: 0 } });
    vi.mocked(createAdminClient).mockReturnValue(
      makeClient({
        strava_connections: connections,
        strava_activities: activities,
      }) as unknown as ReturnType<typeof createAdminClient>,
    );

    await handleStravaEvent(baseDeleteEvent);

    // Se consultó la conexión del owner...
    expect(connections.select).toHaveBeenCalled();
    // ...y al no existir, NUNCA se llama al delete de actividades ni se revalida.
    expect(activities.delete).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("owner conectado pero id ajeno (count 0): el delete se acota a id+athlete_id y no revalida", async () => {
    const connections = makeBuilder({
      maybeSingle: { data: { athlete_id: "athlete-A" }, error: null },
    });
    const activities = makeBuilder({ terminal: { error: null, count: 0 } });
    vi.mocked(createAdminClient).mockReturnValue(
      makeClient({
        strava_connections: connections,
        strava_activities: activities,
      }) as unknown as ReturnType<typeof createAdminClient>,
    );

    await handleStravaEvent({ ...baseDeleteEvent, owner_id: 555 });

    // El delete existe pero está acotado a id + athlete_id (dos .eq).
    expect(activities.delete).toHaveBeenCalledWith({ count: "exact" });
    const eqFields = activities.eq.mock.calls.map((c: unknown[]) => c[0]);
    expect(eqFields).toContain("id");
    expect(eqFields).toContain("athlete_id");
    // count 0 → la actividad no era del owner → no se revalida caché.
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("delete legítimo (actividad del propio owner, count 1): borra y revalida", async () => {
    const connections = makeBuilder({
      maybeSingle: { data: { athlete_id: "athlete-A" }, error: null },
    });
    const activities = makeBuilder({ terminal: { error: null, count: 1 } });
    vi.mocked(createAdminClient).mockReturnValue(
      makeClient({
        strava_connections: connections,
        strava_activities: activities,
      }) as unknown as ReturnType<typeof createAdminClient>,
    );

    await handleStravaEvent({ ...baseDeleteEvent, owner_id: 555, object_id: 999 });

    expect(activities.delete).toHaveBeenCalled();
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

describe("handleStravaEvent — idempotencia del re-fetch (create|update)", () => {
  it("evento duplicado dentro de la ventana: NO re-sincroniza (0 llamadas a Strava)", async () => {
    const connections = makeBuilder({
      maybeSingle: { data: freshConnRow(), error: null },
    });
    // Sincronizada hace 5s; el evento se generó hace 20s → nuestra foto ya es
    // posterior al evento ⇒ es un reintento / duplicado del mismo guardado.
    const activities = makeBuilder({
      maybeSingle: {
        data: { fetched_at: new Date(Date.now() - 5_000).toISOString() },
        error: null,
      },
    });
    vi.mocked(createAdminClient).mockReturnValue(
      makeClient({
        strava_connections: connections,
        strava_activities: activities,
      }) as unknown as ReturnType<typeof createAdminClient>,
    );
    const fetchMock = stubStravaFetch();

    await handleStravaEvent({
      ...baseCreateEvent,
      event_time: Math.floor((Date.now() - 20_000) / 1000),
    });

    // Se consultó `fetched_at` acotado a id + athlete_id...
    const eqFields = activities.eq.mock.calls.map((c: unknown[]) => c[0]);
    expect(eqFields).toContain("id");
    expect(eqFields).toContain("athlete_id");
    // ...y se cortó ANTES de gastar nada: ni red, ni escritura, ni revalidación.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refreshToken).not.toHaveBeenCalled();
    expect(activities.upsert).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("edición legítima posterior (event_time > fetched_at): SÍ sincroniza aunque esté dentro de la ventana", async () => {
    const connections = makeBuilder({
      maybeSingle: { data: freshConnRow(), error: null },
    });
    const activities = makeBuilder({
      maybeSingle: {
        data: { fetched_at: new Date(Date.now() - 5_000).toISOString() },
        error: null,
      },
      terminal: { error: null },
    });
    const details = makeBuilder({ terminal: { error: null } });
    vi.mocked(createAdminClient).mockReturnValue(
      makeClient({
        strava_connections: connections,
        strava_activities: activities,
        strava_activity_details: details,
      }) as unknown as ReturnType<typeof createAdminClient>,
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
    expect(activities.upsert).toHaveBeenCalled();
    expect(revalidateTag).toHaveBeenCalledWith("strava:athlete:athlete-A", "max");
  });

  it("pasada la ventana: SÍ re-sincroniza aunque el evento sea viejo", async () => {
    const connections = makeBuilder({
      maybeSingle: { data: freshConnRow(), error: null },
    });
    // Sincronizada hace 10 min → fuera de la ventana de 60s.
    const activities = makeBuilder({
      maybeSingle: {
        data: { fetched_at: new Date(Date.now() - 600_000).toISOString() },
        error: null,
      },
      terminal: { error: null },
    });
    const details = makeBuilder({ terminal: { error: null } });
    vi.mocked(createAdminClient).mockReturnValue(
      makeClient({
        strava_connections: connections,
        strava_activities: activities,
        strava_activity_details: details,
      }) as unknown as ReturnType<typeof createAdminClient>,
    );
    const fetchMock = stubStravaFetch();

    await handleStravaEvent({
      ...baseCreateEvent,
      event_time: Math.floor((Date.now() - 700_000) / 1000),
    });

    expect(fetchMock).toHaveBeenCalled();
    expect(activities.upsert).toHaveBeenCalled();
  });

  it("actividad nunca vista: no hay dedup posible, sincroniza", async () => {
    const connections = makeBuilder({
      maybeSingle: { data: freshConnRow(), error: null },
    });
    const activities = makeBuilder({
      maybeSingle: { data: null, error: null },
      terminal: { error: null },
    });
    const details = makeBuilder({ terminal: { error: null } });
    vi.mocked(createAdminClient).mockReturnValue(
      makeClient({
        strava_connections: connections,
        strava_activities: activities,
        strava_activity_details: details,
      }) as unknown as ReturnType<typeof createAdminClient>,
    );
    const fetchMock = stubStravaFetch();

    await handleStravaEvent({
      ...baseCreateEvent,
      event_time: Math.floor(Date.now() / 1000),
    });

    expect(fetchMock).toHaveBeenCalled();
    expect(activities.upsert).toHaveBeenCalled();
  });
});
