import Link from "next/link";
import { ArrowLeft, CalendarX2, Footprints, Target } from "lucide-react";

import {
  fetchMyAssignments,
  type AthleteAssignment,
} from "@/lib/athlete/queries";
import {
  dayNum,
  groupByDate,
  monthName,
  relativeDay,
  todayIso as computeTodayIso,
  weekdayTinyFromIso,
  weekIsosOf,
} from "@/lib/athlete/agenda";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { CompactCard } from "@/components/agenda/compact-card";
import { HeroCard } from "@/components/agenda/hero-card";
import { WeekHeader } from "@/components/agenda/week-header";
import { WeekStrip } from "@/components/agenda/week-strip";

import styles from "@/components/agenda/agenda.module.css";

/**
 * Mis entrenos — rediseño "Agenda + Foco".
 *
 * Pantalla servidor en su totalidad: la única interactividad client-side es
 * el toggle del FeedbackEditor (componente "use client"). El filtro de día
 * se pasa por `?day=YYYY-MM-DD` y el toggle de detalles de cada CompactCard
 * usa `<details>` HTML nativo.
 */
export default async function MyTrainingsPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawDay = Array.isArray(params.day) ? params.day[0] : params.day;
  const filterDate =
    rawDay && /^\d{4}-\d{2}-\d{2}$/.test(rawDay) ? rawDay : null;

  const assignments = await fetchMyAssignments();
  const todayIso = computeTodayIso();
  const weekIsos = weekIsosOf(todayIso);

  // Restringe la barra "compliance segmentada" y la tira a los assignments
  // que caen dentro de la semana actual; el timeline puede mostrar todo lo
  // que devuelva la query (que de hecho ya viene ordenado por fecha).
  const focusDate = filterDate ?? todayIso;
  const dayItems = assignments.filter(
    (a) => a.scheduled_date === focusDate,
  );
  const hero: AthleteAssignment | null =
    dayItems.find((a) => a.status === "planned") ?? dayItems[0] ?? null;

  // Para el timeline: mostrar toda la semana, o sólo el día filtrado.
  // Filtramos también assignments fuera de la semana actual (la query trae
  // todos los planeados pero la vista "Agenda" es semanal).
  const weekSet = new Set(weekIsos);
  let visible: AthleteAssignment[] = assignments.filter((a) =>
    filterDate ? a.scheduled_date === filterDate : weekSet.has(a.scheduled_date),
  );
  // No repetir el hero dentro del timeline.
  if (hero) visible = visible.filter((a) => a.id !== hero.id);
  const groups = groupByDate(visible);

  const focusLabel =
    relativeDay(focusDate, todayIso) ??
    `${dayNum(focusDate)} ${monthName(focusDate)}`;

  return (
    <div className={styles.wrap}>
      <header className={styles.pageHead}>
        <Footprints className={`size-6 ${styles.pageHeadIcon}`} aria-hidden />
        <h1>Mis entrenos</h1>
      </header>

      <section className={styles.panel}>
        <WeekHeader assignments={assignments} weekIsos={weekIsos} />
        <WeekStrip
          assignments={assignments}
          weekIsos={weekIsos}
          todayIso={todayIso}
          filterDate={filterDate}
        />
      </section>

      {hero && (
        <section className={styles.focus}>
          <div className={styles.focusHead}>
            <span className={styles.focusEyebrow}>
              <Target className="size-3.5" aria-hidden />
              En foco · {focusLabel}
            </span>
            {filterDate && filterDate !== todayIso && (
              <Link href="/" scroll={false} className={styles.filterClear}>
                <ArrowLeft className="size-3.5" aria-hidden />
                Volver a hoy
              </Link>
            )}
          </div>
          <HeroCard a={hero} todayIso={todayIso} />
        </section>
      )}

      {filterDate && !hero && (
        <div className={styles.emptyDay}>
          <span>
            Sin entrenos el {dayNum(filterDate)} {monthName(filterDate)}.
          </span>
          <Link href="/" scroll={false} className={styles.filterClear}>
            Ver toda la semana
          </Link>
        </div>
      )}

      {groups.length > 0 && (
        <>
          <div className={styles.timelineLabel}>
            {filterDate ? "También este día" : "Toda la semana"}
          </div>
          <div className={styles.timeline}>
            {groups.map(([date, items]) => (
              <TimelineNode
                key={date}
                date={date}
                items={items}
                todayIso={todayIso}
              />
            ))}
          </div>
        </>
      )}

      {!hero && groups.length === 0 && !filterDate && (
        <EmptyState
          icon={CalendarX2}
          title="Aún no tienes entrenos esta semana"
          description="Cuando tu coach te asigne entrenos aparecerán aquí."
        />
      )}
    </div>
  );
}

function TimelineNode({
  date,
  items,
  todayIso,
}: {
  date: string;
  items: AthleteAssignment[];
  todayIso: string;
}) {
  const rel = relativeDay(date, todayIso);
  const isToday = date === todayIso;
  return (
    <div className={`${styles.node} ${isToday ? styles.nodeToday : ""}`}>
      <div className={styles.rail} aria-hidden>
        <span className={styles.railDot} />
        <span className={styles.railLine} />
      </div>
      <div className={styles.nodeBody}>
        <div className={styles.nodeHead}>
          <span className={`${styles.nodeDate} tabular-nums`}>
            <b>{dayNum(date)}</b> {monthName(date)}
          </span>
          <span className={styles.nodeWd}>{weekdayTinyFromIso(date)}</span>
          {rel && <Badge tone={rel === "Hoy" ? "brand" : "neutral"}>{rel}</Badge>}
        </div>
        <div className={styles.nodeItems}>
          {items.map((a) => (
            <CompactCard key={a.id} a={a} />
          ))}
        </div>
      </div>
    </div>
  );
}
