import Link from "next/link";

import {
  fetchMyAssignments,
  fetchMyActivitiesForSummary,
  type AthleteAssignment,
  type StravaActivityLite,
} from "@/lib/athlete/queries";
import {
  DISCIPLINE_META,
  sportToDiscipline,
} from "@/lib/strava/discipline";
import {
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  intensityLabel,
} from "@/lib/strava/format";
import { WeeklySummary } from "@/components/strava/weekly-summary";
import { VerdictBadge } from "@/components/strava/verdict-badge";
import type { Verdict } from "@/lib/strava/match";
import { updateAssignmentStatus } from "./actions";

const STATUS_LABEL: Record<AthleteAssignment["status"], string> = {
  planned: "Pendiente",
  completed: "Hecho",
  skipped: "Omitido",
};

const STATUS_STYLE: Record<AthleteAssignment["status"], string> = {
  planned: "bg-neutral-100 text-neutral-700 ring-1 ring-neutral-200",
  completed: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
  skipped: "bg-amber-100 text-amber-800 ring-1 ring-amber-200",
};

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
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

function ActualBlock({
  match,
  verdict,
}: {
  match: StravaActivityLite;
  verdict: Verdict;
}) {
  const actualDiscipline = sportToDiscipline(match.sport_type);
  const meta = actualDiscipline ? DISCIPLINE_META[actualDiscipline] : null;
  const showPower =
    actualDiscipline === "ciclismo" && match.average_watts != null;

  return (
    <Link
      href={`/strava/actividad/${match.id}`}
      className="mt-3 block rounded-lg border border-[#FC4C02]/30 bg-orange-50/40 p-3 transition hover:border-[#FC4C02]/50"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-base" aria-hidden>
            {meta?.emoji ?? "🟠"}
          </span>
          <span className="text-xs font-semibold text-[#9c2f01]">
            Hecho · Strava
          </span>
          <VerdictBadge verdict={verdict} />
        </div>
        <span className="max-w-[60%] truncate text-xs text-neutral-600">
          {match.name ?? "Actividad"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Mini label="Distancia" value={formatDistance(match.distance_m)} />
        <Mini label="Tiempo" value={formatDuration(match.moving_time_s)} />
        <Mini
          label={intensityLabel(actualDiscipline)}
          value={formatIntensity(match.average_speed_ms, actualDiscipline)}
        />
        <Mini label="Desnivel" value={formatElevation(match.total_elevation_gain)} />
        {match.has_heartrate && (
          <>
            <Mini label="FC media" value={formatHR(match.average_heartrate)} />
            <Mini label="FC máx" value={formatHR(match.max_heartrate)} />
          </>
        )}
        {showPower && (
          <Mini label="Potencia" value={formatPower(match.average_watts)} />
        )}
      </div>
      {verdict.reasons.length > 0 && (
        <p className="mt-2 text-[10px] italic text-neutral-500">
          {verdict.reasons[0]}
        </p>
      )}
    </Link>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[9px] font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </span>
      <span className="text-sm font-medium tabular-nums text-neutral-900">
        {value}
      </span>
    </div>
  );
}

export default async function MyTrainingsPage() {
  const [assignments, summaryActivities] = await Promise.all([
    fetchMyAssignments(),
    fetchMyActivitiesForSummary(),
  ]);
  const groups = groupByDate(assignments);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-semibold">Mis entrenos</h1>

      <div className="mb-6">
        <WeeklySummary activities={summaryActivities} />
      </div>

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
                {items.map((a) => {
                  const expectedMeta = a.discipline_code
                    ? DISCIPLINE_META[a.discipline_code]
                    : null;
                  return (
                    <li
                      key={a.id}
                      className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {expectedMeta && (
                            <span className="text-base" aria-hidden>
                              {expectedMeta.emoji}
                            </span>
                          )}
                          <div>
                            <h3 className="font-semibold text-neutral-900">
                              {a.title}
                            </h3>
                            {expectedMeta && (
                              <span
                                className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${expectedMeta.bg} ${expectedMeta.fg}`}
                              >
                                {expectedMeta.label}
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[a.status]}`}
                        >
                          {STATUS_LABEL[a.status]}
                        </span>
                      </div>

                      {a.description ? (
                        <div className="rounded-md bg-neutral-50 px-3 py-2">
                          <div className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
                            Planeado
                          </div>
                          <p className="whitespace-pre-wrap text-sm text-neutral-800">
                            {a.description}
                          </p>
                        </div>
                      ) : (
                        <p className="text-sm italic text-neutral-400">
                          Sin descripción.
                        </p>
                      )}

                      {a.strava_matches.map((m) => (
                        <ActualBlock
                          key={m.activity.id}
                          match={m.activity}
                          verdict={m.verdict}
                        />
                      ))}

                      <form
                        action={updateAssignmentStatus}
                        className="mt-3 flex flex-wrap gap-1.5"
                      >
                        <input type="hidden" name="id" value={a.id} />
                        {a.status !== "completed" && (
                          <button
                            type="submit"
                            name="status"
                            value="completed"
                            className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            ✓ Marcar hecho
                          </button>
                        )}
                        {a.status !== "skipped" && (
                          <button
                            type="submit"
                            name="status"
                            value="skipped"
                            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                          >
                            Saltar
                          </button>
                        )}
                        {a.status !== "planned" && (
                          <button
                            type="submit"
                            name="status"
                            value="planned"
                            className="rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            ↺ Reabrir
                          </button>
                        )}
                      </form>

                      {a.athlete_feedback && (
                        <p className="mt-2 rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
                          <strong>Tu feedback:</strong> {a.athlete_feedback}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
