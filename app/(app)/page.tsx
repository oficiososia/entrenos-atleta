import Link from "next/link";

import {
  fetchMyAssignments,
  fetchMyActivitiesForSummary,
  type AthleteAssignment,
  type StravaActivityLite,
  type ComplianceKind,
} from "@/lib/athlete/queries";
import {
  DISCIPLINE_META,
  sportToDiscipline,
} from "@/lib/strava/discipline";
import {
  formatDistance,
  formatDuration,
  formatHR,
} from "@/lib/strava/format";
import { WeeklySummary } from "@/components/strava/weekly-summary";
import { WorkoutProfile } from "@/components/workout-profile";
import {
  saveAssignmentFeedback,
  updateAssignmentStatus,
} from "./actions";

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

const COMPLIANCE_LABEL: Record<ComplianceKind, string> = {
  ok: "Cumplido",
  partial: "Parcial",
  off: "Fuera de rango",
  missed: "No realizado",
  pending: "Pendiente",
  unplanned: "Realizado",
};

const COMPLIANCE_CARD_BORDER: Record<ComplianceKind, string> = {
  ok: "border-emerald-300",
  partial: "border-amber-300",
  off: "border-orange-300",
  missed: "border-red-200",
  pending: "border-neutral-200",
  unplanned: "border-sky-200",
};

const COMPLIANCE_PILL: Record<ComplianceKind, string> = {
  ok: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  partial: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  off: "bg-orange-50 text-orange-800 ring-1 ring-orange-200",
  missed: "bg-red-50 text-red-800 ring-1 ring-red-200",
  pending: "bg-neutral-50 text-neutral-700 ring-1 ring-neutral-200",
  unplanned: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
};

const FEELING_EMOJI: Record<string, string> = {
  very_bad: "😖",
  bad: "😕",
  normal: "😐",
  good: "🙂",
  very_good: "😄",
};

const FEELING_LABEL: Record<string, string> = {
  very_bad: "Muy mal",
  bad: "Mal",
  normal: "Normal",
  good: "Bien",
  very_good: "Muy bien",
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

/**
 * Par realizado/planeado al estilo TrainingPeaks.
 * Renderiza "X / Y unidad" si hay los dos; "—" si nada.
 */
function PairCell({
  label,
  actual,
  planned,
  format,
}: {
  label: string;
  actual: number | null | undefined;
  planned: number | null | undefined;
  format: (n: number | null | undefined) => string;
}) {
  const hasActual = actual != null;
  const hasPlanned = planned != null && planned > 0;
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </span>
      <span className="text-sm tabular-nums text-neutral-900">
        {hasActual && hasPlanned ? (
          <>
            <strong className="font-semibold">{format(actual)}</strong>
            <span className="text-neutral-400"> / </span>
            <span className="text-neutral-500">{format(planned)}</span>
          </>
        ) : hasActual ? (
          <strong className="font-semibold">{format(actual)}</strong>
        ) : hasPlanned ? (
          <span className="text-neutral-500">{format(planned)} plan</span>
        ) : (
          <span className="text-neutral-400">—</span>
        )}
      </span>
    </div>
  );
}

function ActualLink({
  match,
}: {
  match: StravaActivityLite;
}) {
  const actualDiscipline = sportToDiscipline(match.sport_type);
  const meta = actualDiscipline ? DISCIPLINE_META[actualDiscipline] : null;
  return (
    <Link
      href={`/strava/actividad/${match.id}`}
      className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#FC4C02]/30 bg-orange-50/40 px-2 py-1 text-xs text-[#9c2f01] hover:border-[#FC4C02]/60"
    >
      <span aria-hidden>{meta?.emoji ?? "🟠"}</span>
      <span className="font-medium">Strava</span>
      <span className="text-neutral-600">·</span>
      <span className="max-w-[16rem] truncate text-neutral-700">
        {match.name ?? "Actividad"}
      </span>
      <span className="text-neutral-400">→</span>
    </Link>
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
              <ul className="flex flex-col gap-3">
                {items.map((a) => {
                  const expectedMeta = a.discipline_code
                    ? DISCIPLINE_META[a.discipline_code]
                    : null;
                  const primary = a.strava_matches[0]?.activity ?? null;
                  const compliance = a.compliance;
                  const borderClass = COMPLIANCE_CARD_BORDER[compliance.kind];

                  return (
                    <li
                      key={a.id}
                      className={`rounded-xl border-l-4 border-y border-r bg-white p-4 shadow-sm ${borderClass}`}
                    >
                      {/* Cabecera */}
                      <div className="mb-3 flex items-start justify-between gap-2">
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
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              {expectedMeta && (
                                <span
                                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${expectedMeta.bg} ${expectedMeta.fg}`}
                                >
                                  {expectedMeta.label}
                                </span>
                              )}
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${COMPLIANCE_PILL[compliance.kind]}`}
                                title={
                                  compliance.pct != null
                                    ? `${compliance.pct.toFixed(0)}% sobre ${compliance.basis === "distance" ? "distancia" : "tiempo"} planeada`
                                    : undefined
                                }
                              >
                                {COMPLIANCE_LABEL[compliance.kind]}
                                {compliance.pct != null
                                  ? ` · ${compliance.pct.toFixed(0)}%`
                                  : ""}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[a.status]}`}
                        >
                          {STATUS_LABEL[a.status]}
                        </span>
                      </div>

                      {/* Workout profile (mini gráfico de la forma) */}
                      {a.structure && (
                        <div className="mb-3">
                          <WorkoutProfile structure={a.structure} height={56} />
                        </div>
                      )}

                      {/* Realizado / Planeado */}
                      <div className="mb-3 grid grid-cols-3 gap-3 rounded-md bg-neutral-50 px-3 py-2">
                        <PairCell
                          label="Tiempo"
                          actual={primary?.moving_time_s ?? null}
                          planned={a.planned?.duration_s ?? null}
                          format={(n) => formatDuration(n ?? null)}
                        />
                        <PairCell
                          label="Distancia"
                          actual={primary?.distance_m ?? null}
                          planned={a.planned?.distance_m ?? null}
                          format={(n) => formatDistance(n ?? null)}
                        />
                        <PairCell
                          label="FC media"
                          actual={primary?.average_heartrate ?? null}
                          planned={null}
                          format={(n) => formatHR(n ?? null)}
                        />
                      </div>

                      {/* Descripción del coach */}
                      {a.description && (
                        <div className="mb-2">
                          <div className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
                            Planeado
                          </div>
                          <p className="whitespace-pre-wrap text-sm text-neutral-800">
                            {a.description}
                          </p>
                        </div>
                      )}

                      {/* Link a actividad real */}
                      {primary && <ActualLink match={primary} />}

                      {/* Feedback del atleta (vista) */}
                      {(a.athlete_rpe != null ||
                        a.athlete_feeling ||
                        a.athlete_feedback) && (
                        <div className="mt-3 rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
                          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                            {a.athlete_rpe != null && (
                              <span className="rounded bg-white px-2 py-0.5 ring-1 ring-neutral-200">
                                RPE {a.athlete_rpe}/10
                              </span>
                            )}
                            {a.athlete_feeling && (
                              <span className="rounded bg-white px-2 py-0.5 ring-1 ring-neutral-200">
                                {FEELING_EMOJI[a.athlete_feeling]}{" "}
                                {FEELING_LABEL[a.athlete_feeling]}
                              </span>
                            )}
                          </div>
                          {a.athlete_feedback && (
                            <p className="whitespace-pre-wrap">
                              {a.athlete_feedback}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Acciones rápidas: cambio de estado */}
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

                      {/* Detalle: RPE + feeling + nota */}
                      <details className="group mt-2">
                        <summary className="cursor-pointer select-none text-xs text-neutral-500 hover:underline">
                          {a.athlete_rpe != null ||
                          a.athlete_feeling ||
                          a.athlete_feedback
                            ? "✎ Editar feedback"
                            : "+ Añadir RPE / feeling / nota"}
                        </summary>
                        <form
                          action={saveAssignmentFeedback}
                          className="mt-2 flex flex-col gap-2 rounded-md bg-neutral-50 p-3"
                        >
                          <input type="hidden" name="id" value={a.id} />
                          <label className="flex items-center gap-2 text-xs text-neutral-700">
                            <span className="w-24 shrink-0">RPE (0-10)</span>
                            <select
                              name="rpe"
                              defaultValue={
                                a.athlete_rpe != null
                                  ? String(a.athlete_rpe)
                                  : ""
                              }
                              className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm tabular-nums"
                            >
                              <option value="">—</option>
                              {Array.from({ length: 11 }, (_, i) => (
                                <option key={i} value={i}>
                                  {i}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="flex items-center gap-2 text-xs text-neutral-700">
                            <span className="w-24 shrink-0">Cómo te ha ido</span>
                            <div className="flex gap-1">
                              {(
                                [
                                  "very_bad",
                                  "bad",
                                  "normal",
                                  "good",
                                  "very_good",
                                ] as const
                              ).map((f) => (
                                <label
                                  key={f}
                                  className="cursor-pointer rounded-md border border-neutral-300 bg-white px-2 py-1 text-base has-[:checked]:border-neutral-900 has-[:checked]:bg-neutral-100"
                                  title={FEELING_LABEL[f]}
                                >
                                  <input
                                    type="radio"
                                    name="feeling"
                                    value={f}
                                    defaultChecked={a.athlete_feeling === f}
                                    className="sr-only"
                                  />
                                  <span aria-hidden>{FEELING_EMOJI[f]}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                          <textarea
                            name="feedback"
                            defaultValue={a.athlete_feedback ?? ""}
                            rows={2}
                            placeholder="Notas: cómo estuvo el entreno, sensaciones, condiciones..."
                            className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
                          />
                          <button
                            type="submit"
                            className="self-end rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white"
                          >
                            Guardar
                          </button>
                        </form>
                      </details>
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
