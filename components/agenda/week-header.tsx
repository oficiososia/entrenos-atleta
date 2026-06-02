import { Activity, Clock, Mountain } from "lucide-react";

import type { AthleteAssignment } from "@/lib/athlete/queries";
import {
  accentVarForAssignment,
  weekRangeLabel,
  weeklySummary,
} from "@/lib/athlete/agenda";
import { formatDuration } from "@/lib/strava/format";

import styles from "./agenda.module.css";

/**
 * Cabecera del panel "Esta semana": título + rango + KPIs + barra segmentada
 * con un segmento por entreno coloreado por compliance/status.
 */
export function WeekHeader({
  assignments,
  weekIsos,
}: {
  assignments: AthleteAssignment[];
  weekIsos: string[];
}) {
  const s = weeklySummary(assignments, weekIsos);
  const inWeek = assignments.filter((a) => weekIsos.includes(a.scheduled_date));
  const done = inWeek.filter((a) => a.status === "completed").length;
  const pct = inWeek.length ? Math.round((done / inWeek.length) * 100) : 0;
  const range = weekRangeLabel(weekIsos);

  return (
    <div>
      <div className={styles.wheadTop}>
        <div className={styles.wheadTitle}>
          <h2>Esta semana</h2>
          <span className={styles.wheadRange}>{range}</span>
        </div>
        <div className={styles.wheadKpis}>
          <span className={styles.kpi}>
            <Activity className="size-3.5" aria-hidden />
            <b className="tabular-nums">{s.count}</b> entrenos
          </span>
          <span className={styles.kpi}>
            <Clock className="size-3.5" aria-hidden />
            <b className="tabular-nums">{formatDuration(s.time_s)}</b>
          </span>
          <span className={styles.kpi}>
            <Mountain className="size-3.5" aria-hidden />
            <b className="tabular-nums">{Math.round(s.elev_m)} m</b>
          </span>
        </div>
      </div>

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
