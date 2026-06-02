import {
  Activity,
  Clock,
  Flame,
  Minus,
  Mountain,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";

import type { AthleteAssignment } from "@/lib/athlete/queries";
import {
  accentVarForAssignment,
  weekRangeLabel,
  weekTrend,
  weeklySummary,
  type Trend,
  type WeeklySummary,
} from "@/lib/athlete/agenda";
import { formatDuration } from "@/lib/strava/format";

import styles from "./agenda.module.css";

/**
 * Cabecera del panel "Esta semana": título + rango + KPIs + barra segmentada
 * con un segmento por entreno coloreado por compliance/status.
 *
 * Props nuevas (A2/A4):
 *  - `targetTss`: si está set, muestra "X target · Y actual (Z%)" con barra de
 *    progreso y badge RAMP si la heurística lo indica. `null` → bloque oculto.
 *  - `actualTss`: TSS acumulado real de la semana (de `weeklySummary.tss`).
 *  - `prevWeek`: resumen de la semana anterior para calcular flechas WoW.
 *    Sin este prop, no se muestran flechas.
 */
export function WeekHeader({
  assignments,
  weekIsos,
  targetTss = null,
  actualTss,
  prevWeek,
}: {
  assignments: AthleteAssignment[];
  weekIsos: string[];
  targetTss?: number | null;
  actualTss?: number;
  prevWeek?: WeeklySummary | null;
}) {
  const s = weeklySummary(assignments, weekIsos);
  const tssNow = actualTss ?? s.tss;
  const inWeek = assignments.filter((a) => weekIsos.includes(a.scheduled_date));
  const done = inWeek.filter((a) => a.status === "completed").length;
  const pct = inWeek.length ? Math.round((done / inWeek.length) * 100) : 0;
  const range = weekRangeLabel(weekIsos);

  const trend = prevWeek ? weekTrend(s, prevWeek) : null;

  // Target TSS block — solo si targetTss numérico.
  const hasTarget = typeof targetTss === "number" && targetTss > 0;
  const targetPct = hasTarget
    ? Math.min(100, Math.round((tssNow / targetTss) * 100))
    : 0;

  // RAMP heurística:
  //   - Si conocemos el target de la semana anterior y > prev → RAMP.
  //   - Como fallback (no tenemos prev target aún), si target > actualTss * 1.10
  //     → RAMP (el coach pide una semana más cargada de lo que el atleta
  //     viene haciendo).
  const isRamp =
    hasTarget && (tssNow === 0 ? targetTss > 0 : targetTss > tssNow * 1.1);

  return (
    <div>
      <div className={styles.wheadTop}>
        <div className={styles.wheadTitle}>
          <h2>Esta semana</h2>
          <span className={styles.wheadRange}>{range}</span>
        </div>
        <div className={styles.wheadKpis}>
          <KpiItem
            icon={<Activity className="size-3.5" aria-hidden />}
            value={s.count}
            label="entrenos"
            trend={trend?.entrenos}
            pct={trend?.pct.entrenos}
          />
          <KpiItem
            icon={<Clock className="size-3.5" aria-hidden />}
            value={formatDuration(s.time_s)}
            trend={trend?.time}
            pct={trend?.pct.time}
          />
          <KpiItem
            icon={<Mountain className="size-3.5" aria-hidden />}
            value={`${Math.round(s.elev_m)} m`}
            trend={trend?.elev}
            pct={trend?.pct.elev}
          />
          {tssNow > 0 || hasTarget ? (
            <KpiItem
              icon={<Zap className="size-3.5" aria-hidden />}
              value={`${Math.round(tssNow)} TSS`}
              trend={trend?.tss}
              pct={trend?.pct.tss}
            />
          ) : null}
        </div>
      </div>

      {hasTarget && (
        <div className={styles.tssTarget}>
          <div className={styles.tssTargetRow}>
            <span className={styles.tssTargetLabel}>
              <Zap className="size-3.5" aria-hidden />
              <b className="tabular-nums">{Math.round(targetTss)}</b> TSS target
              {" · "}
              <b className="tabular-nums">{Math.round(tssNow)}</b> actual
              {" "}
              <span className={styles.tssTargetPct}>({targetPct}%)</span>
            </span>
            {isRamp && (
              <span className={styles.rampBadge}>
                <Flame className="size-3" aria-hidden />
                RAMP
              </span>
            )}
          </div>
          <div className={styles.tssTargetBar} role="presentation">
            <span
              className={styles.tssTargetFill}
              style={{ width: `${targetPct}%` }}
            />
          </div>
        </div>
      )}

      {inWeek.length > 0 && (
        <div className={styles.wcompl}>
          <div className={styles.wcomplBar} role="presentation">
            {inWeek.map((a) => (
              <span
                key={a.id}
                className={styles.wcomplSeg}
                style={{ background: accentVarForAssignment(a) }}
                title={a.title}
              />
            ))}
          </div>
          <span className={`${styles.wcomplTxt} tabular-nums`}>
            {done}/{inWeek.length}{" "}
            <span>cumplidos · {pct}%</span>
          </span>
        </div>
      )}
    </div>
  );
}

// ───────────────────────────────────────────────────────────  KPI + arrow

function KpiItem({
  icon,
  value,
  label,
  trend,
  pct,
}: {
  icon: React.ReactNode;
  value: React.ReactNode;
  label?: string;
  trend?: Trend;
  pct?: number;
}) {
  return (
    <span className={styles.kpi}>
      {icon}
      <b className="tabular-nums">{value}</b>
      {label ? ` ${label}` : null}
      {trend ? <TrendArrow trend={trend} pct={pct} /> : null}
    </span>
  );
}

function TrendArrow({ trend, pct }: { trend: Trend; pct?: number }) {
  let title = "vs semana anterior";
  if (typeof pct === "number" && Number.isFinite(pct)) {
    const sign = pct > 0 ? "+" : "";
    title = `vs semana anterior: ${sign}${Math.round(pct * 100)}%`;
  } else if (pct === Number.POSITIVE_INFINITY) {
    title = "vs semana anterior: nuevo";
  }

  const cls = `${styles.trendIcon} ${
    trend === "up"
      ? styles.trendUp
      : trend === "down"
        ? styles.trendDown
        : styles.trendFlat
  }`;

  const Icon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;

  return (
    <span title={title} aria-label={title} className="inline-flex">
      <Icon className={cls} aria-hidden />
    </span>
  );
}
