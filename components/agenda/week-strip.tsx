import Link from "next/link";

import type { AthleteAssignment } from "@/lib/athlete/queries";
import {
  WEEKDAY_SHORT,
  dayAccent,
  dayNum,
  groupByDate,
  weekLoad,
} from "@/lib/athlete/agenda";
import type { GoalEvent } from "@/lib/athlete/goal-events";
import { formatDuration } from "@/lib/strava/format";
import { cn } from "@/lib/utils";

import styles from "./agenda.module.css";

/**
 * Tira semanal lun→dom. Cada día es un Link a la misma ruta con
 * `?day=YYYY-MM-DD`; el día actualmente filtrado tiene URL al día
 * "limpio" para que un segundo click quite el filtro.
 *
 * Si se pasa `eventsByDate`, los días con un evento objetivo reciben un
 * anillo dorado/ámbar y un `title` que incluye el nombre del evento.
 */
export function WeekStrip({
  assignments,
  weekIsos,
  todayIso,
  filterDate,
  eventsByDate,
}: {
  assignments: AthleteAssignment[];
  weekIsos: string[];
  todayIso: string;
  filterDate: string | null;
  eventsByDate?: Map<string, GoalEvent[]>;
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

        const dayEvents = eventsByDate?.get(iso) ?? [];
        const hasEvent = dayEvents.length > 0;
        const eventTitle = hasEvent
          ? `Evento: ${dayEvents.map((e) => `${e.priority} · ${e.name}`).join(", ")}`
          : null;

        // Anillo dorado/ámbar para días con evento objetivo. Funciona en light
        // y dark gracias a las clases utility de Tailwind con opacidad.
        const title = eventTitle
          ?? (items.length ? `${items.length} entreno(s)` : "Sin entrenos");

        return (
          <Link
            key={iso}
            href={href}
            scroll={false}
            className={cn(
              styles.day,
              isToday && styles.dayToday,
              isSel && styles.daySel,
              hasEvent && "ring-2 ring-amber-400/80 dark:ring-amber-300/70",
            )}
            title={title}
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
