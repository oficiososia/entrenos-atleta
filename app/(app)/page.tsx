import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarX2,
  Footprints,
  Target,
} from "lucide-react";

import {
  fetchMyAssignments,
  fetchNextScheduledDate,
  type AthleteAssignment,
} from "@/lib/athlete/queries";
import { getCurrentAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAthletePMC } from "@/lib/strava/metrics-sql";
import { PmcChart } from "@/components/strava/pmc-chart";
import {
  dayNum,
  groupByDate,
  isoOfUtc,
  monthName,
  parseIso,
  relativeDay,
  todayIso as computeTodayIso,
  weekdayLongFromIso,
  weekdayTinyFromIso,
  weeklySummary,
  weekIsosOf,
} from "@/lib/athlete/agenda";
import { fetchCurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import {
  eventsByDateSet,
  fetchMyGoalEvents,
  nextAEvent,
} from "@/lib/athlete/goal-events";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { CompactCard } from "@/components/agenda/compact-card";
import { GoalCard } from "@/components/agenda/goal-card";
import { HeroCard } from "@/components/agenda/hero-card";
import { WeekHeader } from "@/components/agenda/week-header";
import { WeekStrip } from "@/components/agenda/week-strip";
import {
  AgendaSkeleton,
  MiniPmcSkeleton,
} from "@/components/agenda/agenda-skeleton";

import styles from "@/components/agenda/agenda.module.css";

/**
 * Mis entrenos — rediseño "Agenda + Foco".
 *
 * Pantalla servidor en su totalidad: la única interactividad client-side es
 * el toggle del FeedbackEditor (componente "use client"). El filtro de día
 * se pasa por `?day=YYYY-MM-DD` y el toggle de detalles de cada CompactCard
 * usa `<details>` HTML nativo.
 *
 * Streaming: el shell (header "Mis entrenos") renderea de inmediato; los
 * bloques pesados (`fetchMyAssignments` y `getAthletePMC`) viven en
 * componentes async envueltos en <Suspense> para que cada uno stream cuando
 * está listo, en lugar de bloquear toda la página al request más lento.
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

  return (
    <div className={styles.wrap}>
      <header className={styles.pageHead}>
        <Footprints className={`size-6 ${styles.pageHeadIcon}`} aria-hidden />
        <h1>Mis entrenos</h1>
      </header>

      <Suspense fallback={<MiniPmcSkeleton />}>
        <MiniPmcSection />
      </Suspense>

      <Suspense fallback={<AgendaSkeleton />}>
        <AgendaSections filterDate={filterDate} />
      </Suspense>
    </div>
  );
}

async function MiniPmcSection() {
  const athlete = await getCurrentAthlete();
  if (!athlete) return null;
  const supabase = await createClient();
  const pmcPoints = await getAthletePMC(supabase, athlete.id, 28);
  if (pmcPoints.length === 0) return null;

  return (
    <section className={styles.panel} aria-label="Carga 28 días">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Carga · 28 días
        </h2>
        <Link
          href="/strava"
          className="text-xs text-[color:var(--color-fg-subtle)] hover:text-[color:var(--color-fg)]"
        >
          Ver PMC completa →
        </Link>
      </div>
      <PmcChart points={pmcPoints} variant="mini" />
    </section>
  );
}

async function AgendaSections({ filterDate }: { filterDate: string | null }) {
  // Only fetch ±7 days from today (enough for the weekly agenda view).
  const todayDate = new Date();
  const fromDate = new Date(todayDate);
  fromDate.setUTCDate(fromDate.getUTCDate() - 7);
  const toDate = new Date(todayDate);
  toDate.setUTCDate(toDate.getUTCDate() + 7);
  const fromIso = fromDate.toISOString().slice(0, 10);
  const toIso = toDate.toISOString().slice(0, 10);

  const [assignments, athlete] = await Promise.all([
    fetchMyAssignments({ from: fromIso, to: toIso }),
    getCurrentAthlete(),
  ]);
  const todayIso = computeTodayIso();
  const weekIsos = weekIsosOf(todayIso);

  // ── Prev week (lunes-domingo de la semana anterior) para WoW arrows.
  const monday = parseIso(weekIsos[0]);
  monday.setUTCDate(monday.getUTCDate() - 7);
  const prevWeekIsos = weekIsosOf(isoOfUtc(monday));
  const currSummary = weeklySummary(assignments, weekIsos);
  const prevSummary = weeklySummary(assignments, prevWeekIsos);

  // ── Target TSS del microciclo activo (puede ser null si no hay periodización).
  let targetTss: number | null = null;
  // ── Eventos objetivo (A/B/C) — para hero card "X semanas hasta tu A race"
  //    y para el anillo dorado en la tira semanal.
  let nextA = null as ReturnType<typeof nextAEvent>;
  let eventsByDate = new Map() as ReturnType<typeof eventsByDateSet>;
  if (athlete) {
    const supabase = await createClient();
    const [meta, goalEvents] = await Promise.all([
      fetchCurrentMicrocycleTarget(supabase, athlete.id, weekIsos[0]),
      fetchMyGoalEvents(supabase, athlete.id),
    ]);
    targetTss = meta?.targetTss ?? null;
    nextA = nextAEvent(goalEvents, todayIso);
    eventsByDate = eventsByDateSet(goalEvents);
  }

  // Restringe la barra "compliance segmentada" y la tira a los assignments
  // que caen dentro de la semana actual; el timeline puede mostrar todo lo
  // que devuelva la query (que de hecho ya viene ordenado por fecha).
  const focusDate = filterDate ?? todayIso;
  const dayItems = assignments.filter((a) => a.scheduled_date === focusDate);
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
    <>
      {nextA && (
        <section className="mb-4">
          <GoalCard nextA={nextA} todayIso={todayIso} />
        </section>
      )}

      <section className={styles.panel}>
        <WeekHeader
          assignments={assignments}
          weekIsos={weekIsos}
          targetTss={targetTss}
          actualTss={currSummary.tss}
          prevWeek={prevSummary}
        />
        <WeekStrip
          assignments={assignments}
          weekIsos={weekIsos}
          todayIso={todayIso}
          filterDate={filterDate}
          eventsByDate={eventsByDate}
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
        <EmptyWeek todayIso={todayIso} />
      )}
    </>
  );
}

/**
 * Semana sin entrenos. Son DOS situaciones distintas y hasta ahora se contaban
 * como una sola: «tu coach no te ha asignado nada» se le mostraba también al
 * atleta que tiene el plan entero montado y solo espera a que arranque. A quien
 * tiene un Ironman con 38 semanas generadas, decirle que su entrenador no ha
 * hecho nada no es un matiz: es lo contrario de la verdad.
 */
async function EmptyWeek({ todayIso }: { todayIso: string }) {
  const nextIso = await fetchNextScheduledDate(todayIso);

  if (!nextIso) {
    return (
      <EmptyState
        icon={<CalendarX2 className="size-6" aria-hidden />}
        title="Aún no tienes entrenos"
        description="Cuando tu coach te asigne entrenos aparecerán aquí."
      />
    );
  }

  const days = Math.round(
    (parseIso(nextIso).getTime() - parseIso(todayIso).getTime()) / 86_400_000,
  );
  const weeks = Math.floor(days / 7);
  const cuando =
    days <= 1
      ? "mañana"
      : days < 7
        ? `en ${days} días`
        : weeks === 1
          ? "en 1 semana"
          : `en ${weeks} semanas`;

  return (
    <EmptyState
      icon={<CalendarCheck2 className="size-6" aria-hidden />}
      title="Tu plan todavía no ha arrancado"
      description={`Tu primer entreno es el ${weekdayLongFromIso(nextIso)} ${dayNum(nextIso)} de ${monthName(nextIso)} — ${cuando}. Hasta entonces no tienes nada programado.`}
      action={
        <Link
          href={`/calendario?ym=${nextIso.slice(0, 7)}`}
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-4 text-sm font-medium text-[color:var(--color-fg)] transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
        >
          Ver el plan completo
        </Link>
      }
    />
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
