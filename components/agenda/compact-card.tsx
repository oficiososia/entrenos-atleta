import { ChevronDown, Clock, Heart, MapPin } from "lucide-react";

import type {
  AthleteAssignment,
  StravaActivityLite,
} from "@/lib/athlete/queries";
import { Badge } from "@/components/ui/badge";
import { WorkoutProfile } from "@/components/workout-profile";
import {
  formatDistance,
  formatDuration,
  formatHR,
  formatPercent,
} from "@/lib/strava/format";
import {
  accentVarForAssignment,
} from "@/lib/athlete/agenda";
import { formatRest, formatStrengthDose } from "@/lib/athlete/strength";

import {
  COMPLIANCE_LABEL,
  COMPLIANCE_TONE,
  DISCIPLINE_LABEL,
  FeedbackTags,
  SportTile,
  StatusActions,
  StravaLink,
  statusBadge,
} from "./_shared";
import { FeedbackDisclosure } from "./feedback-disclosure";

import styles from "./agenda.module.css";

interface MetricRowProps {
  icon: typeof Clock;
  label: string;
  actual: number | null | undefined;
  planned: number | null | undefined;
  format: (n: number | null | undefined) => string;
}

function DetailMetric({
  icon: Icon,
  label,
  actual,
  planned,
  format,
}: MetricRowProps) {
  const hasA = actual != null;
  const hasP = planned != null && planned > 0;
  return (
    <div className={styles.dm}>
      <span className={styles.dmH}>
        <Icon className="size-3.5" aria-hidden /> {label}
      </span>
      <span className={`${styles.dmV} tabular-nums`}>
        {hasA ? (
          <strong>{format(actual)}</strong>
        ) : hasP ? (
          <span className={styles.dmP}>{format(planned)} plan</span>
        ) : (
          <span className={styles.dmNone}>—</span>
        )}
        {hasA && hasP && (
          <span className={styles.dmP}> / {format(planned)}</span>
        )}
      </span>
    </div>
  );
}

/**
 * Tarjeta compacta para el timeline: cabecera siempre visible (sport,
 * título, badges, perfil + métricas) y detalle expandible con `<details>`
 * nativo (sin client state).
 *
 * El chevron rota via `details[open] .cardChev` en el CSS module.
 */
export function CompactCard({ a }: { a: AthleteAssignment }) {
  const sb = statusBadge(a.status, a.compliance);
  const primary: StravaActivityLite | null =
    a.strava_matches[0]?.activity ?? null;
  const accent = accentVarForAssignment(a);

  return (
    <details
      className={styles.card}
      style={{ ["--c" as string]: accent }}
    >
      <summary>
        <div className={styles.cardRow}>
          <SportTile discipline={a.discipline_code} />
          <div className={styles.cardMain}>
            <div className={styles.cardTitleline}>
              <h3>{a.title}</h3>
              <Badge tone={sb.tone}>{sb.label}</Badge>
            </div>
            <div className={styles.cardSub}>
              {a.discipline_code && (
                <Badge tone="neutral">
                  {DISCIPLINE_LABEL[a.discipline_code]}
                </Badge>
              )}
              <Badge tone={COMPLIANCE_TONE[a.compliance.kind]}>
                {COMPLIANCE_LABEL[a.compliance.kind]}
                {a.compliance.pct != null
                  ? ` · ${formatPercent(a.compliance.pct)}`
                  : ""}
              </Badge>
            </div>
          </div>
          {a.structure && (
            <div className={styles.cardProfile}>
              <WorkoutProfile structure={a.structure} height={40} />
            </div>
          )}
          <div className={`${styles.cardMetrics} tabular-nums`}>
            <span>
              <Clock className="size-3.5" aria-hidden />
              {formatDuration(
                primary?.moving_time_s ?? a.planned?.duration_s ?? null,
              )}
            </span>
            <span>
              <MapPin className="size-3.5" aria-hidden />
              {formatDistance(
                primary?.distance_m ?? a.planned?.distance_m ?? null,
              )}
            </span>
          </div>
          <span className={styles.cardChev}>
            <ChevronDown className="size-5" aria-hidden />
          </span>
        </div>
      </summary>

      <div className={styles.cardDetail}>
        {a.description && <p className={styles.cardDesc}>{a.description}</p>}

        {/* Los ejercicios de fuerza van dentro del desplegable, igual que el
            resto del detalle: en la tarjeta cerrada solo cabe el resumen. */}
        {a.strength.length > 0 && (
          <ol className={styles.strength}>
            {a.strength.map((item) => (
              <li key={item.ord} className={styles.strengthItem}>
                <span className={styles.strengthName}>
                  <span className={styles.strengthOrd}>{item.ord}.</span>{" "}
                  {item.name}
                  {item.principal && (
                    <span className={styles.strengthPrincipal}>Principal</span>
                  )}
                </span>
                <span className={styles.strengthDose}>
                  {formatStrengthDose(item)}
                </span>
                <span className={styles.strengthRest}>
                  Descanso {formatRest(item.rest_s)}
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className={styles.cardMetricsFull}>
          <DetailMetric
            icon={Clock}
            label="Tiempo"
            actual={primary?.moving_time_s ?? null}
            planned={a.planned?.duration_s ?? null}
            format={(n) => formatDuration(n ?? null)}
          />
          <DetailMetric
            icon={MapPin}
            label="Distancia"
            actual={primary?.distance_m ?? null}
            planned={a.planned?.distance_m ?? null}
            format={(n) => formatDistance(n ?? null)}
          />
          <DetailMetric
            icon={Heart}
            label="FC media"
            actual={primary?.average_heartrate ?? null}
            planned={null}
            format={(n) => formatHR(n ?? null)}
          />
        </div>
        {primary && <StravaLink match={primary} />}
        <FeedbackTags a={a} />
        <StatusActions a={a} variant="compact" />
        <div className={styles.fbDisc}>
          <FeedbackDisclosure assignment={a} variant="compact" />
        </div>
      </div>
    </details>
  );
}
