import { createClient } from "@/lib/supabase/server";
import { ActivityCard, type ActivityForCard } from "@/components/strava/activity-card";
import { WeeklySummary } from "@/components/strava/weekly-summary";
import {
  AthleteStatsHeader,
  type AthleteStats,
} from "@/components/strava/athlete-stats-header";

export const dynamic = "force-dynamic";

interface StatusRow {
  connected: boolean;
  strava_athlete_id: number | null;
  connected_at: string | null;
  scope: string | null;
}

async function getStatus(): Promise<StatusRow> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("strava_status");
  const row = (data ?? [])[0] as StatusRow | undefined;
  return (
    row ?? { connected: false, strava_athlete_id: null, connected_at: null, scope: null }
  );
}

const ACTIVITY_FIELDS =
  "id, name, sport_type, start_date_local, distance_m, moving_time_s, " +
  "total_elevation_gain, average_speed_ms, average_heartrate, max_heartrate, " +
  "average_watts, max_watts, calories, has_heartrate";

async function getActivities(): Promise<ActivityForCard[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select(ACTIVITY_FIELDS)
    .order("start_date_local", { ascending: false })
    .limit(30);
  if (error || !data) return [];
  return data as unknown as ActivityForCard[];
}

async function getAthleteStats(): Promise<AthleteStats | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("strava_athlete_meta")
    .select("stats")
    .maybeSingle();
  return (data?.stats as AthleteStats | null) ?? null;
}

const ERROR_MESSAGES: Record<string, string> = {
  missing_params: "Faltaron parametros en la respuesta de Strava.",
  bad_state: "El estado de seguridad no coincide. Vuelve a intentarlo.",
  exchange_failed: "No se pudo intercambiar el codigo con Strava.",
  save_failed: "No se pudo guardar la conexion. Intentalo de nuevo.",
  access_denied: "Cancelaste la autorizacion en Strava.",
};

function groupByDay<T extends { start_date_local: string }>(items: T[]) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const day = item.start_date_local.slice(0, 10);
    const list = map.get(day) ?? [];
    list.push(item);
    map.set(day, list);
  }
  return Array.from(map.entries()).sort(([a], [b]) => b.localeCompare(a));
}

function formatGroupDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

export default async function StravaPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string; synced?: string }>;
}) {
  const params = await searchParams;
  const status = await getStatus();
  const [activities, stats] = status.connected
    ? await Promise.all([getActivities(), getAthleteStats()])
    : [[], null];
  const grouped = groupByDay(activities);
  const errorMsg = params.error
    ? (ERROR_MESSAGES[params.error] ?? `Error: ${params.error}`)
    : null;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold">Strava</h1>

      {params.connected === "1" && !errorMsg && (
        <div className="mb-4 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Conexión con Strava completada.
        </div>
      )}
      {params.synced && (
        <div className="mb-4 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Sincronizadas {params.synced} actividades.
        </div>
      )}
      {errorMsg && (
        <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {status.connected ? (
        <>
          <header className="mb-6 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-[#FC4C02]/10 text-xl">
                🟠
              </div>
              <div>
                <p className="text-sm font-medium text-neutral-900">
                  Conectado a Strava
                </p>
                {status.strava_athlete_id != null && (
                  <p className="text-xs text-neutral-500">
                    ID #{status.strava_athlete_id}
                    {status.connected_at &&
                      ` · desde ${new Date(status.connected_at).toLocaleDateString("es-ES")}`}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <form action="/api/strava/sync" method="POST">
                <button
                  type="submit"
                  className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-800"
                >
                  Sincronizar
                </button>
              </form>
              <a
                href="/strava/webhook"
                className="rounded-md border border-neutral-300 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                Auto-sync (webhook)
              </a>
              <form action="/api/strava/disconnect" method="POST">
                <button
                  type="submit"
                  className="rounded-md border border-neutral-300 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
                >
                  Desconectar
                </button>
              </form>
            </div>
          </header>

          {stats && (
            <div className="mb-6">
              <AthleteStatsHeader stats={stats} />
            </div>
          )}

          <div className="mb-6">
            <WeeklySummary activities={activities} />
          </div>

          <section>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-neutral-500">
              Actividades recientes
            </h2>
            {grouped.length === 0 ? (
              <p className="rounded-md bg-white p-4 text-sm text-neutral-600 shadow-sm">
                Pulsa &laquo;Sincronizar&raquo; para traer tus actividades.
              </p>
            ) : (
              <ul className="flex flex-col gap-6">
                {grouped.map(([day, items]) => (
                  <li key={day} className="flex flex-col gap-2">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-neutral-500">
                      {formatGroupDate(day)}
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {items.map((a) => (
                        <li key={a.id}>
                          <ActivityCard
                            activity={a}
                            href={`/strava/actividad/${a.id}`}
                          />
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
          <p className="mb-4 text-sm text-neutral-700">
            Conecta tu cuenta de Strava para que tus actividades aparezcan junto
            a los entrenos que te asigna tu entrenador.
          </p>
          <a
            href="/api/strava/authorize"
            className="inline-flex items-center gap-2 rounded-md bg-[#FC4C02] px-4 py-2 text-sm font-medium text-white hover:bg-[#e34602]"
          >
            Conectar con Strava
          </a>
          <p className="mt-3 text-xs text-neutral-500">
            Permisos: leer tus actividades (incluidas privadas). Puedes
            desconectar cuando quieras.
          </p>
        </div>
      )}
    </div>
  );
}
