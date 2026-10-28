import Link from "next/link";
import { IconoDeSensacion } from "@/components/hoy/icono-de-sensacion";
import {
  ExternalLink,
  MapPin,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { Icon, iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

import {
  type AthleteAssignment,
  type ComplianceKind,
  type ActividadLite,
} from "@/lib/athlete/queries";
import { DISCIPLINE_META, sportToDiscipline } from "@/lib/actividades/discipline";
import {
  formatDistance,
  formatDuration,
  formatHR,
  formatPercent,
} from "@/lib/actividades/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StrengthList } from "@/components/strength-list";
import { SPORT_COLOR, SportIcon } from "@/components/icons/sport";
import { WorkoutProfile } from "@/components/workout-profile";
import { EntrenoPorBloquesVista } from "@/components/entreno-por-bloques";
import { cn } from "@/lib/utils";
import {
  saveAssignmentFeedback,
  updateAssignmentStatus,
} from "@/app/(app)/actions";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { SinDatosDelReloj } from "@/components/agenda/sin-datos-del-reloj";
import { CampoDolor } from "@/components/lesiones/campo-dolor";
import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";

const STATUS_LABEL: Record<AthleteAssignment["status"], string> = {
  planned: "Pendiente",
  completed: "Hecho",
  skipped: "Omitido",
};

const STATUS_TONE: Record<
  AthleteAssignment["status"],
  "neutral" | "success" | "warning"
> = {
  planned: "neutral",
  completed: "success",
  skipped: "warning",
};

/**
 * Si el atleta no ha marcado el entreno y la fecha ya pasó sin actividad
 * emparejada, mostramos "Atrasado" en vez de "Pendiente" para reflejar que el
 * tiempo de hacerlo se ha pasado. El compliance pill ya da el detalle.
 */
function getStatusBadge(
  status: AthleteAssignment["status"],
  compliance: AthleteAssignment["compliance"],
): { label: string; tone: "neutral" | "success" | "warning" | "danger" } {
  if (status === "planned" && compliance.kind === "missed") {
    return { label: "Atrasado", tone: "danger" };
  }
  return { label: STATUS_LABEL[status], tone: STATUS_TONE[status] };
}

const COMPLIANCE_LABEL: Record<ComplianceKind, string> = {
  ok: "Cumplido",
  partial: "Parcial",
  off: "Fuera de rango",
  missed: "No realizado",
  "sin-dato": "Sin datos",
  pending: "Pendiente",
  unplanned: "Realizado",
};

const COMPLIANCE_TONE: Record<
  ComplianceKind,
  "success" | "warning" | "offrange" | "danger" | "info" | "neutral"
> = {
  ok: "success",
  partial: "warning",
  off: "offrange",
  missed: "danger",
  "sin-dato": "neutral",
  pending: "neutral",
  unplanned: "info",
};

/**
 * Color de la barra lateral y de la barra de progreso compliance.
 * Usa CSS vars del sistema visual.
 */
const COMPLIANCE_COLOR_VAR: Record<ComplianceKind, string> = {
  ok: "var(--color-success)",
  partial: "var(--color-warning)",
  // Antes era `--color-warning`, EXACTAMENTE el mismo valor que `partial`: en
  // la tarjeta de entreno el atleta no podía distinguir «lo hice a medias» de
  // «lo hice, pero fuera del rango prescrito», que para su entrenador son dos
  // cosas distintas. Ya tiene token propio (naranja, entre ámbar y rojo).
  off: "var(--color-offrange)",
  missed: "var(--color-danger)",
  // Pasó y no nos ha llegado nada suyo: gris, no rojo (`lib/actividades/hecho-del-dia.ts`).
  "sin-dato": "var(--color-fg-subtle)",
  pending: "var(--color-border)",
  unplanned: "var(--color-info)",
};

const FEELING_LABEL: Record<string, string> = {
  very_bad: "Muy mal",
  bad: "Mal",
  normal: "Normal",
  good: "Bien",
  very_good: "Muy bien",
};

interface MetricRowProps {
  icon: ComponenteIcono;
  label: string;
  actual: number | null | undefined;
  planned: number | null | undefined;
  format: (n: number | null | undefined) => string;
  /** Marcada sin datos del reloj: lo hecho es lo planificado, en gris y con «≈». */
  segunPlan?: boolean;
}

function MetricRow({
  icon: Icon,
  label,
  actual,
  planned,
  format,
  segunPlan = false,
}: MetricRowProps) {
  const hasActual = actual != null;
  const hasPlanned = planned != null && planned > 0;
  if (segunPlan && !hasActual && hasPlanned) {
    return (
      <div className="flex items-center gap-2 text-sm" data-segun-plan>
        <Icon className="size-3.5 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
        <span className="text-[11px] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">{label}</span>
        <span className="ml-auto tabular-nums text-[color:var(--color-fg-muted)]" title="Según lo planificado">
          ≈{format(planned)}
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 text-sm">
      <Icon
        className="size-3.5 shrink-0 text-[color:var(--color-fg-subtle)]"
        aria-hidden
      />
      <span className="text-[11px] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
        {label}
      </span>
      <span className="ml-auto tabular-nums">
        {hasActual && hasPlanned ? (
          <>
            <strong className="font-semibold text-[color:var(--color-fg)]">
              {format(actual)}
            </strong>
            <span className="text-[color:var(--color-fg-subtle)]"> / </span>
            <span className="text-[color:var(--color-fg-muted)]">
              {format(planned)}
            </span>
          </>
        ) : hasActual ? (
          <strong className="font-semibold text-[color:var(--color-fg)]">
            {format(actual)}
          </strong>
        ) : hasPlanned ? (
          <span className="text-[color:var(--color-fg-muted)]">
            {format(planned)}{" "}
            <span className="text-[color:var(--color-fg-subtle)]">plan</span>
          </span>
        ) : (
          <span className="text-[color:var(--color-fg-subtle)]">—</span>
        )}
      </span>
    </div>
  );
}

function ActualLink({
  match,
  expectedDiscipline,
}: {
  match: ActividadLite;
  expectedDiscipline: AthleteAssignment["discipline_code"];
}) {
  const actualDiscipline = sportToDiscipline(match.sport_type);
  const mismatched =
    expectedDiscipline != null &&
    actualDiscipline != null &&
    actualDiscipline !== expectedDiscipline;
  return (
    <Link
      href={`/actividades/${match.id}`}
      className={cn(
        "mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors",
        "border-[color:var(--color-brand)]/30 bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)] hover:border-[color:var(--color-brand)]/60",
      )}
    >
      <SportIcon
        discipline={actualDiscipline}
        className="size-3.5"
        aria-hidden
      />
      <span className="font-medium">Hecho</span>
      <span className="text-[color:var(--color-fg-subtle)]">·</span>
      <span className="max-w-[16rem] truncate text-[color:var(--color-fg-muted)]">
        {match.name ?? "Actividad"}
      </span>
      {mismatched && (
        <Badge tone="warning" className="ml-1">
          disciplina distinta
        </Badge>
      )}
      <ExternalLink
        className="size-3 text-[color:var(--color-fg-subtle)]"
        aria-hidden
      />
    </Link>
  );
}

export function AssignmentCard({
  a,
  dolor,
  lesionesDelDolor,
  conIntervals = false,
}: {
  a: AthleteAssignment;
  /** ¿Tiene intervals.icu conectado? Decide si «Sin datos del reloj» lleva «Cómo grabarlo». */
  conIntervals?: boolean;
  /** Con lesión abierta, el dolor ya apuntado (o `null`); `undefined` = no se pide. */
  dolor?: number | null;
  /** Con más de una lesión abierta, entre cuáles elige a cuál va el dolor. */
  lesionesDelDolor?: readonly LesionParaElDolor[];
}) {
  const expectedMeta = a.discipline_code
    ? DISCIPLINE_META[a.discipline_code]
    : null;
  const primary = a.actividades_emparejadas[0]?.activity ?? null;
  const compliance = a.compliance;
  const complianceColor = COMPLIANCE_COLOR_VAR[compliance.kind];
  const complianceLabel = COMPLIANCE_LABEL[compliance.kind];
  const compliancePct = compliance.pct != null ? compliance.pct : null;
  const progressPct =
    compliance.kind === "pending" || compliance.kind === "sin-dato"
      ? 0
      : compliancePct != null
        ? Math.max(0, Math.min(100, compliancePct))
        : compliance.kind === "ok"
          ? 100
          : compliance.kind === "missed"
            ? 0
            : 50;

  const discipline = a.discipline_code;
  const sportFg = discipline
    ? SPORT_COLOR[discipline]
    : "text-[color:var(--color-fg-muted)]";

  return (
    <Card
      className="relative overflow-hidden border-l-4 p-0"
      style={{ borderLeftColor: complianceColor }}
    >
      <div className="p-4 sm:p-5">
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex size-9 shrink-0 items-center justify-center"
              aria-hidden
            >
              <SportIcon
                discipline={discipline}
                className={cn("size-5", sportFg)}
              />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-semibold text-[color:var(--color-fg)]">
                {a.title}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {expectedMeta && (
                  <Badge tone="neutral">{expectedMeta.label}</Badge>
                )}
                <Badge
                  tone={COMPLIANCE_TONE[compliance.kind]}
                  title={
                    compliance.pct != null
                      ? `${formatPercent(compliance.pct)} sobre ${
                          compliance.basis === "distance"
                            ? "distancia"
                            : "tiempo"
                        } planeada`
                      : undefined
                  }
                >
                  {complianceLabel}
                  {compliance.pct != null
                    ? ` · ${formatPercent(compliance.pct)}`
                    : ""}
                </Badge>
              </div>
            </div>
          </div>
          {(() => {
            const sb = getStatusBadge(a.status, compliance);
            return (
              <Badge tone={sb.tone} className="shrink-0">
                {sb.label}
              </Badge>
            );
          })()}
        </div>

        {a.sin_datos_del_reloj && <SinDatosDelReloj conIntervals={conIntervals} className="mt-1" />}

        {/* Barra de progreso compliance */}
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[color:var(--color-surface-2)]">
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor: complianceColor,
            }}
            aria-hidden
          />
        </div>

        {a.structure && (
          <div className="mt-4">
            <WorkoutProfile structure={a.structure} height={56} />
          </div>
        )}

        {/* Métricas inline */}
        <div className="mt-4 flex flex-col gap-1.5 rounded-md border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-2)] px-3 py-2">
          <MetricRow
            icon={iconoNexo("tiempo")}
            label="Tiempo"
            actual={primary?.moving_time_s ?? null}
            planned={a.planned?.duration_s || null}
            format={(n) => formatDuration(n ?? null)}
            segunPlan={a.sin_datos_del_reloj}
          />
          <MetricRow
            icon={MapPin}
            label="Distancia"
            actual={primary?.distance_m ?? null}
            planned={a.planned?.distance_m ?? null}
            format={(n) => formatDistance(n ?? null, a.discipline_code)}
            segunPlan={a.sin_datos_del_reloj}
          />
          <MetricRow
            icon={iconoNexo("pulso")}
            label="FC media"
            actual={primary?.average_heartrate ?? null}
            planned={null}
            format={(n) => formatHR(n ?? null)}
          />
        </div>

        {a.bloques ? (
          <div className="mt-3">
            <div className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
              Planeado
            </div>
            <EntrenoPorBloquesVista entreno={a.bloques} className="mt-1.5" />
          </div>
        ) : a.description ? (
          <div className="mt-3">
            <div className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
              Planeado
            </div>
            <p className="whitespace-pre-wrap text-sm text-[color:var(--color-fg)]">
              {a.description}
            </p>
          </div>
        ) : null}

        {/* La fuerza no tiene `structure` (ese modelo es de zonas y distancias),
            así que sus ejercicios van aparte. `a.description` sigue arriba: es
            la dosis en el formato literal del entrenador y no se sustituye. */}
        <StrengthList items={a.strength} />

        {primary && (
          <ActualLink match={primary} expectedDiscipline={discipline} />
        )}

        {(a.athlete_rpe != null ||
          a.athlete_feeling ||
          a.athlete_feedback) && (
          <div className="mt-3 rounded-md border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-2)] px-3 py-2 text-sm text-[color:var(--color-fg)]">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
              {a.athlete_rpe != null && (
                <span className="rounded bg-[color:var(--color-surface)] px-2 py-0.5 ring-1 ring-[color:var(--color-border)]">
                  RPE {a.athlete_rpe}/10
                </span>
              )}
              {a.athlete_feeling && (
                <span className="rounded bg-[color:var(--color-surface)] px-2 py-0.5 ring-1 ring-[color:var(--color-border)]">
                  <IconoDeSensacion sensacion={a.athlete_feeling} className="mr-1 inline size-3.5 align-[-2px]" />
                  {FEELING_LABEL[a.athlete_feeling]}
                </span>
              )}
            </div>
            {a.athlete_feedback && (
              <p className="whitespace-pre-wrap">{a.athlete_feedback}</p>
            )}
          </div>
        )}

        {/* Acciones de estado. Sin confirmación al acertar: el badge de estado
            de la tarjeta ya cambia al revalidar. El fallo sí avisa. */}
        <AssignmentActionForm
          action={updateAssignmentStatus}
          className="mt-4 flex flex-wrap gap-1.5"
        >
          <input type="hidden" name="id" value={a.id} />
          {a.status !== "completed" && (
            <Button
              type="submit"
              name="status"
              value="completed"
              variant="success"
              size="sm"
              formAware
            >
              <Icon name="hecho" className="size-3.5" aria-hidden />
              Marcar hecho
            </Button>
          )}
          {a.status !== "skipped" && (
            <Button
              type="submit"
              name="status"
              value="skipped"
              variant="outline"
              size="sm"
              formAware
            >
              <SkipForward className="size-3.5" aria-hidden />
              Saltar
            </Button>
          )}
          {a.status !== "planned" && (
            <Button
              type="submit"
              name="status"
              value="planned"
              variant="ghost"
              size="sm"
              formAware
            >
              <RotateCcw className="size-3.5" aria-hidden />
              Reabrir
            </Button>
          )}
        </AssignmentActionForm>

        {/* Feedback */}
        <details className="group mt-3">
          <summary className="cursor-pointer select-none text-xs text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)] hover:underline">
            {a.athlete_rpe != null || a.athlete_feeling || a.athlete_feedback
              ? "Editar feedback"
              : "Añadir RPE / feeling / nota"}
          </summary>
          <AssignmentActionForm
            action={saveAssignmentFeedback}
            successMessage="Feedback guardado"
            className="mt-2 flex flex-col gap-2 rounded-md border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-2)] p-3"
          >
            <input type="hidden" name="id" value={a.id} />
            <label className="flex items-center gap-2 text-xs text-[color:var(--color-fg)]">
              <span className="w-24 shrink-0 text-[color:var(--color-fg-muted)]">
                RPE (0-10)
              </span>
              <select
                name="rpe"
                defaultValue={
                  a.athlete_rpe != null ? String(a.athlete_rpe) : ""
                }
                className="cursor-pointer rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2 py-1 text-sm tabular-nums text-[color:var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-brand)] focus-visible:ring-offset-1"
              >
                <option value="">—</option>
                {Array.from({ length: 11 }, (_, i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2 text-xs text-[color:var(--color-fg)]">
              <span className="w-24 shrink-0 text-[color:var(--color-fg-muted)]">
                Cómo te ha ido
              </span>
              <div className="flex gap-1">
                {(
                  ["very_bad", "bad", "normal", "good", "very_good"] as const
                ).map((f) => (
                  <label
                    key={f}
                    className="cursor-pointer rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2 py-1 text-base transition-colors has-[:checked]:border-[color:var(--color-fg)] has-[:checked]:bg-[color:var(--color-surface-2)]"
                    title={FEELING_LABEL[f]}
                  >
                    <input
                      type="radio"
                      name="feeling"
                      value={f}
                      defaultChecked={a.athlete_feeling === f}
                      className="sr-only"
                    />
                    <IconoDeSensacion sensacion={f} className="size-5" strokeWidth={1.75} />
                  </label>
                ))}
              </div>
            </div>
            <textarea
              name="feedback"
              defaultValue={a.athlete_feedback ?? ""}
              rows={2}
              placeholder="Notas: cómo estuvo el entreno, sensaciones, condiciones..."
              className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-sm text-[color:var(--color-fg)] placeholder:text-[color:var(--color-fg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-brand)] focus-visible:ring-offset-1"
            />
            {dolor !== undefined && (
              <div>
                <CampoDolor id={a.id} guardado={dolor} lesiones={lesionesDelDolor} />
              </div>
            )}
            <Button
              type="submit"
              variant="brand"
              size="sm"
              formAware
              className="self-end"
            >
              Guardar
            </Button>
          </AssignmentActionForm>
        </details>
      </div>
    </Card>
  );
}
