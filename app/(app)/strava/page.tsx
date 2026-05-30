import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface StatusRow {
  connected: boolean;
  strava_athlete_id: number | null;
  connected_at: string | null;
  scope: string | null;
}

interface ActivityRow {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
}

async function getStatus(): Promise<StatusRow> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("strava_status");
  const row = (data ?? [])[0] as StatusRow | undefined;
  return (
    row ?? { connected: false, strava_athlete_id: null, connected_at: null, scope: null }
  );
}

async function getRecentActivities(): Promise<ActivityRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select("id, name, sport_type, start_date_local, distance_m, moving_time_s")
    .order("start_date_local", { ascending: false })
    .limit(20);
  if (error || !data) return [];
  return data as ActivityRow[];
}

const ERROR_MESSAGES: Record<string, string> = {
  missing_params: "Faltaron parametros en la respuesta de Strava.",
  bad_state: "El estado de seguridad no coincide. Vuelve a intentarlo.",
  exchange_failed: "No se pudo intercambiar el codigo con Strava.",
  save_failed: "No se pudo guardar la conexion. Intentalo de nuevo.",
  access_denied: "Cancelaste la autorizacion en Strava.",
};

function formatDistance(m: number | null): string {
  if (m == null) return "";
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m)} m`;
}
function formatDuration(s: number | null): string {
  if (s == null) return "";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
}
function formatLocalDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });
}

export default async function StravaPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string; synced?: string }>;
}) {
  const params = await searchParams;
  const status = await getStatus();
  const activities = status.connected ? await getRecentActivities() : [];
  const errorMsg = params.error
    ? (ERROR_MESSAGES[params.error] ?? `Error: ${params.error}`)
    : null;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold">Strava</h1>

      {params.connected === "1" && !errorMsg && (
        <div className="mb-4 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Conexion con Strava completada.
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
          <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
            <p className="mb-1 text-sm">
              <strong>Estado:</strong>{" "}
              <span className="text-emerald-700">Conectado</span>
            </p>
            {status.strava_athlete_id != null && (
              <p className="text-sm text-neutral-600">
                ID Strava: {status.strava_athlete_id}
              </p>
            )}
            {status.connected_at && (
              <p className="text-sm text-neutral-600">
                Conectado el{" "}
                {new Date(status.connected_at).toLocaleString("es-ES")}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <form action="/api/strava/sync" method="POST">
                <button
                  type="submit"
                  className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white"
                >
                  Sincronizar ahora
                </button>
              </form>
              <form action="/api/strava/disconnect" method="POST">
                <button
                  type="submit"
                  className="rounded-md border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50"
                >
                  Desconectar
                </button>
              </form>
            </div>
          </div>

          <section className="mt-6">
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-neutral-500">
              Actividades recientes
            </h2>
            {activities.length === 0 ? (
              <p className="rounded-md bg-white p-4 text-sm text-neutral-600 shadow-sm">
                Pulsa &laquo;Sincronizar ahora&raquo; para traer tus
                actividades.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {activities.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between rounded-md border border-neutral-200 bg-white px-4 py-3 shadow-sm"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">
                        {a.name ?? "Sin titulo"}
                      </span>
                      <span className="text-xs text-neutral-500">
                        {formatLocalDate(a.start_date_local)} ·{" "}
                        {a.sport_type ?? "—"}
                      </span>
                    </div>
                    <div className="text-right text-xs text-neutral-600">
                      <div>{formatDistance(a.distance_m)}</div>
                      <div>{formatDuration(a.moving_time_s)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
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
            desconectar en cualquier momento.
          </p>
        </div>
      )}
    </div>
  );
}
