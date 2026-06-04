"use client";

import Link from "next/link";
import {
  Clock,
  MapPin,
  Gauge,
  Mountain,
  Heart,
  Zap,
  Flame,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { SportIcon, SPORT_BG, SPORT_COLOR } from "@/components/icons/sport";
import { cn } from "@/lib/utils";
import { sportLabel, sportToDiscipline } from "@/lib/strava/discipline";
import {
  formatCalories,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  intensityLabel,
} from "@/lib/strava/format";
import { PairModal } from "@/components/strava/pair-modal";

export interface ActivityForCard {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
  average_speed_ms: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_watts: number | null;
  max_watts: number | null;
  calories: number | null;
  has_heartrate: boolean | null;
  matched_assignment_id?: string | null;
  manual_pair?: boolean | null;
}

function Metric({
  icon: Icon,
  label,
  value,
  emphasis,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
        <Icon className="size-3" aria-hidden />
        {label}
      </span>
      <span
        className={cn(
          "tabular-nums",
          emphasis
            ? "text-lg font-semibold text-[color:var(--color-fg)]"
            : "text-sm text-[color:var(--color-fg-muted)]",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * Sparkline decorativo: SVG inline, sin datos reales. Da look "data-dense".
 */
function Sparkline({ seed }: { seed: number }) {
  // Genera un patrón determinista basado en seed (id de actividad).
  const W = 80;
  const H = 40;
  const N = 14;
  const points: string[] = [];
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1)) * W;
    // Pseudo-random determinista
    const r = Math.sin(seed * 0.013 + i * 0.9) * 0.5 + 0.5;
    const y = H - (r * (H - 8) + 4);
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const path = `M ${points.join(" L ")}`;
  const area = `${path} L ${W},${H} L 0,${H} Z`;
  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      className="shrink-0 text-[color:var(--color-brand)] opacity-70"
      aria-hidden
    >
      <path d={area} fill="currentColor" fillOpacity={0.12} />
      <path d={path} fill="none" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  );
}

export function ActivityCard({
  activity,
  href,
}: {
  activity: ActivityForCard;
  href?: string;
}) {
  const discipline = sportToDiscipline(activity.sport_type);
  const showPower = discipline === "ciclismo" && activity.average_watts != null;
  const showSparkline = activity.has_heartrate && activity.average_heartrate != null;

  const card = (
    <article
      className={cn(
        "group flex flex-col gap-3 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 shadow-sm",
        "transition-all duration-200 hover:border-[color:var(--color-fg-subtle)] hover:shadow-md",
      )}
    >
      {/* Header: chip + nombre + hora + sparkline */}
      <header className="flex items-start gap-3">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg",
            discipline ? SPORT_BG[discipline] : "bg-[color:var(--color-surface-2)]",
          )}
          aria-hidden
        >
          <SportIcon
            discipline={discipline}
            className={cn(
              "size-5",
              discipline ? SPORT_COLOR[discipline] : "text-[color:var(--color-fg-muted)]",
            )}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            <Badge tone="default">{sportLabel(activity.sport_type)}</Badge>
            <time className="text-xs text-[color:var(--color-fg-subtle)]">
              {new Date(activity.start_date_local).toLocaleTimeString("es-ES", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </div>
          <h3 className="truncate text-base font-semibold text-[color:var(--color-fg)]">
            {activity.name ?? "Actividad sin nombre"}
          </h3>
        </div>
        {showSparkline && <Sparkline seed={activity.id} />}
      </header>

      {/* Métricas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric
          icon={MapPin}
          label="Distancia"
          value={formatDistance(activity.distance_m)}
          emphasis
        />
        <Metric
          icon={Clock}
          label="Tiempo"
          value={formatDuration(activity.moving_time_s)}
          emphasis
        />
        <Metric
          icon={Gauge}
          label={intensityLabel(discipline)}
          value={formatIntensity(activity.average_speed_ms, discipline)}
        />
        <Metric
          icon={Mountain}
          label="Desnivel"
          value={formatElevation(activity.total_elevation_gain)}
        />
        {activity.has_heartrate && (
          <>
            <Metric icon={Heart} label="FC media" value={formatHR(activity.average_heartrate)} />
            <Metric icon={Heart} label="FC máx" value={formatHR(activity.max_heartrate)} />
          </>
        )}
        {showPower && (
          <>
            <Metric icon={Zap} label="Potencia" value={formatPower(activity.average_watts)} />
            <Metric icon={Zap} label="Pot. máx" value={formatPower(activity.max_watts)} />
          </>
        )}
        {activity.calories != null && (
          <Metric icon={Flame} label="Calorías" value={formatCalories(activity.calories)} />
        )}
      </div>

      {/* Footer: emparejamiento manual */}
      <footer
        className="flex items-center justify-end"
        onClick={(e) => {
          // The card may be inside a <Link>; stop the bubble so opening the
          // modal doesn't navigate to the activity detail.
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <PairModal
          activityId={activity.id}
          activityDateIso={activity.start_date_local}
          currentAssignmentId={activity.matched_assignment_id ?? null}
          isManual={!!activity.manual_pair}
        />
      </footer>
    </article>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
      >
        {card}
      </Link>
    );
  }
  return card;
}
