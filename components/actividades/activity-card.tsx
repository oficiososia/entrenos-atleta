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
import { sportLabel, sportToDiscipline } from "@/lib/actividades/discipline";
import {
  formatCalories,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  intensityLabel,
} from "@/lib/actividades/format";
import type { ActivitySparkline } from "@/lib/actividades/sparkline";
import { PairModal } from "@/components/actividades/pair-modal";
import { esIdIntervals, etiquetaOrigen } from "@/lib/actividades/fusion";
import type { Fuente } from "@/lib/actividades/reglas";

export interface ActivityForCard {
  /**
   * Id canónico (lib/actividades): el de intervals.icu (`i…`) o, si solo
   * llega por TrainingPeaks, el suyo (`tp-<uuid>`).
   */
  id: string;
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
  /** De qué fuentes llega (indicador discreto de origen al pie de la tarjeta). */
  fuentes?: Fuente[];
  /** Plataforma de origen según intervals.icu (GARMIN_CONNECT…), o TRAININGPEAKS. */
  origen?: string | null;
  /**
   * Tiene día pero no hora (solo TrainingPeaks, que no la trae): la tarjeta no
   * pinta ninguna, porque su `start_date_local` es la medianoche del día.
   */
  sin_hora?: boolean;
  /**
   * Perfil real de la actividad (FC/potencia/velocidad), ya reducido a un
   * puñado de puntos en el servidor — ver lib/actividades/sparkline.ts y
   * `getActivitiesForAthlete`. Opcional: el llamador de
   * calendario/dia/[date] todavía no lo rellena, así que aquí llega
   * `undefined` — se trata igual que "sin streams": no se dibuja nada.
   */
  sparkline?: ActivitySparkline | null;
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
 * Color por MÉTRICA (qué se mide), no por marca ni por disciplina — misma
 * familia de tokens que components/actividades/streams-chart.tsx, con par
 * claro/oscuro ya calibrado para no apagarse contra el fondo casi negro.
 */
const SPARKLINE_COLOR: Record<ActivitySparkline["metric"], string> = {
  heartrate: "var(--metric-hr)",
  watts: "var(--metric-power)",
  velocity_smooth: "var(--metric-speed)",
};

/**
 * Sparkline REAL: perfil de la métrica elegida por
 * `computeActivitySparkline` (FC > potencia > velocidad), ya reducido a
 * ~20-40 puntos en el servidor. Antes esto era ruido determinista sembrado
 * con el id de la actividad — ver historial. Sin dato no se llama a este
 * componente en absoluto (ver `showSparkline` en `ActivityCard`).
 */
function Sparkline({ data }: { data: ActivitySparkline }) {
  const W = 80;
  const H = 40;
  const PAD = 4;
  const values = data.points;
  const n = values.length;

  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min === max) {
    // Serie plana de verdad (p. ej. ritmo constante en pista): no dividir
    // por cero, dibujar una línea recta a media altura en vez de nada.
    min -= 1;
    max += 1;
  }

  const points = values.map((v, i) => {
    const x = (i / (n - 1)) * W;
    const y = H - PAD - ((v - min) / (max - min)) * (H - PAD * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const path = `M ${points.join(" L ")}`;
  const area = `${path} L ${W},${H} L 0,${H} Z`;
  const color = SPARKLINE_COLOR[data.metric];

  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      className="shrink-0"
      aria-hidden
    >
      <path d={area} fill={color} fillOpacity={0.15} />
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
  const sparkline = activity.sparkline;
  // Sin streams reales (actividad sin detalle, o serie sin puntos válidos
  // suficientes) no se dibuja nada — nunca una línea plana inventada.
  const showSparkline = !!sparkline && sparkline.points.length >= 2;
  // Una sesión que solo existe en TrainingPeaks es de antes del plan: nunca se
  // empareja ni se da por hecha desde aquí (`manuallyPairActivity` la rechaza),
  // así que no se ofrece el botón: solo las de intervals.icu.
  const sePuedeEmparejar = esIdIntervals(activity.id);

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
            {!activity.sin_hora && (
              <time className="text-xs text-[color:var(--color-fg-subtle)]">
                {new Date(activity.start_date_local).toLocaleTimeString("es-ES", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            )}
          </div>
          <h3 className="truncate text-base font-semibold text-[color:var(--color-fg)]">
            {activity.name ?? "Actividad sin nombre"}
          </h3>
        </div>
        {showSparkline && sparkline && <Sparkline data={sparkline} />}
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

      {/* Footer: de dónde llega (discreto) + emparejamiento manual */}
      <footer
        className="flex items-center justify-between gap-2"
        onClick={(e) => {
          // The card may be inside a <Link>; stop the bubble so opening the
          // modal doesn't navigate to the activity detail.
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <span className="truncate text-[11px] text-[color:var(--color-fg-subtle)]">
          {activity.fuentes && activity.fuentes.length > 0
            ? `Vía ${etiquetaOrigen({ fuentes: activity.fuentes, origen: activity.origen ?? null })}`
            : null}
        </span>
        {sePuedeEmparejar && (
          <PairModal
            activityId={activity.id}
            activityDateIso={activity.start_date_local}
            currentAssignmentId={activity.matched_assignment_id ?? null}
            isManual={!!activity.manual_pair}
          />
        )}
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
