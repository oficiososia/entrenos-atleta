import Link from "next/link";

import type { AthleteAssignment } from "@/lib/athlete/queries";
import {
  WEEKDAY_SHORT,
  dayAccent,
  dayNum,
  groupByDate,
  weekLoad,
} from "@/lib/athlete/agenda";
import { formatDuration } from "@/lib/strava/format";
import { cn } from "@/lib/utils";

import styles from "./agenda.module.css";

/**
 * Tira semanal lun→dom. Cada día es un Link a la misma ruta con
 * `?day=YYYY-MM-DD`; el día actualmente filtrado tiene URL al día
 * "limpio" para que un segundo click quite el filtro.
 */
export function WeekStrip({
  assignments,
  weekIsos,
  todayIso,
  filterDate,
}: {
  assignments: AthleteAssignment[];
  weekIsos: string[];
  todayIso: string;
  filterDate: string | null;
}) {
  const load = weekLoad(assignments, weekIsos);
  const maxLoad = Math.max(1, ...load);
  const byDate = new Map(groupByDate(assignments));

  return (
    <div className={styles.strip}>
      {weekIsos.map((iso, i) => {
        const items = byDate.get(iso) ?? [];
        const isToday = iso === todayIso;
        const isSel = filterDate === iso;
        const seconds = load[i];
        const h = seconds > 0 ? Math.max(8, (seconds / maxLoad) * 46) : 0;
        const accent = items.length ? dayAccent(items) : "var(--color-border)";
        const href = isSel ? "/" : `/?day=${iso}`;

        return (
          <Link
            key={iso}
            href={href}
            scroll={false}
            className={cn(
              styles.day,
              isToday && styles.dayToday,
              isSel && styles.daySel,
            )}
            title={items.length ? `${items.length} entreno(s)` : "Sin entrenos"}
            aria-current={isSel ? "true" : undefined}
          >
            <span className={styles.dayWd}>{WEEKDAY_SHORT[i]}</span>
            <span className={`${styles.dayN} tabular-nums`}>{dayNum(iso)}</span>
            <span className={styles.dayBarwrap}>
              {h > 0 ? (
                <span
                  className={styles.dayBar}
                  style={{ height: `${h}px`, background: accent }}
                />
              ) : (
                <span className={styles.dayRest}>·</span>
              )}
            </span>
            <span className={`${styles.dayDur} tabular-nums`}>
              {seconds > 0 ? formatDuration(seconds) : ""}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
