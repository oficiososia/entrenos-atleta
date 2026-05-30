import {
  fetchMyAssignments,
  type AthleteAssignment,
  type StravaActivityLite,
} from "@/lib/athlete/queries";

const STATUS_LABEL: Record<AthleteAssignment["status"], string> = {
  planned: "Pendiente",
  completed: "Hecho",
  skipped: "Omitido",
};

const STATUS_STYLE: Record<AthleteAssignment["status"], string> = {
  planned: "bg-neutral-100 text-neutral-700",
  completed: "bg-emerald-100 text-emerald-800",
  skipped: "bg-amber-100 text-amber-800",
};

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function formatDistance(m: number | null): string {
  if (m == null) return "";
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m)} m`;
}

function formatDuration(s: number | null): string {
  if (s == null) return "";
  const h = Math.floor(s / 3600);
  const min = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${min}m` : `${min} min`;
}

function groupByDate(items: AthleteAssignment[]) {
  const map = new Map<string, AthleteAssignment[]>();
  for (const item of items) {
    const list = map.get(item.scheduled_date) ?? [];
    list.push(item);
    map.set(item.scheduled_date, list);
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}

function StravaMatchBadge({ activity }: { activity: StravaActivityLite }) {
  const distance = formatDistance(activity.distance_m);
  const duration = formatDuration(activity.moving_time_s);
  const parts = [duration, distance].filter(Boolean);
  return (
    <div className="mt-2 flex items-center gap-2 rounded-md border border-[#FC4C02]/30 bg-orange-50/60 px-3 py-1.5 text-xs">
      <span
        className="inline-block size-2 rounded-full bg-[#FC4C02]"
        aria-hidden
      />
      <span className="font-medium text-[#9c2f01]">Strava</span>
      <span className="text-neutral-700">
        {activity.name ?? activity.sport_type ?? "Actividad"} ·{" "}
        {parts.join(" · ")}
      </span>
    </div>
  );
}

export default async function MyTrainingsPage() {
  const assignments = await fetchMyAssignments();
  const groups = groupByDate(assignments);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold">Mis entrenos</h1>

      {groups.length === 0 ? (
        <p className="rounded-md bg-white p-6 text-center text-neutral-600 shadow-sm">
          Aún no tienes entrenos asignados.
        </p>
      ) : (
        <ul className="flex flex-col gap-6">
          {groups.map(([date, items]) => (
            <li key={date} className="flex flex-col gap-2">
              <h2 className="text-xs font-medium uppercase tracking-wide text-neutral-500">
                {formatDate(date)}
              </h2>
              <ul className="flex flex-col gap-2">
                {items.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <h3 className="font-medium">{a.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[a.status]}`}
                      >
                        {STATUS_LABEL[a.status]}
                      </span>
                    </div>
                    {a.description ? (
                      <p className="whitespace-pre-wrap text-sm text-neutral-700">
                        {a.description}
                      </p>
                    ) : (
                      <p className="text-sm italic text-neutral-400">
                        Sin descripción.
                      </p>
                    )}
                    {a.strava_matches.map((m) => (
                      <StravaMatchBadge key={m.id} activity={m} />
                    ))}
                    {a.athlete_feedback && (
                      <p className="mt-2 rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
                        <strong>Tu feedback:</strong> {a.athlete_feedback}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
