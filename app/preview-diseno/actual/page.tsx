/**
 * TEMPORAL — banco de medición del estado ACTUAL. Se borra tras el visto bueno.
 *
 * Monta los componentes REALES de la home del atleta con fixtures
 * (`../fixtures.ts`) para poder medir el DOM que renderizan de verdad:
 * tamaños de fuente, alturas de toque y contraste. Vive fuera del grupo
 * `(app)` para saltarse la comprobación de sesión.
 */
import { GoalCard } from "@/components/agenda/goal-card";
import { HeroCard } from "@/components/agenda/hero-card";
import { CompactCard } from "@/components/agenda/compact-card";
import { WeekHeader } from "@/components/agenda/week-header";
import { WeekStrip } from "@/components/agenda/week-strip";
import { Badge } from "@/components/ui/badge";
import { groupByDate, weekdayTinyFromIso, dayNum, monthName, relativeDay } from "@/lib/athlete/agenda";
import type { GoalEvent } from "@/lib/athlete/goal-events";

import styles from "@/components/agenda/agenda.module.css";
import { HOY, HOY_HECHO, SEMANA, TODAY, weekIsos } from "../fixtures";

const NEXT_A: GoalEvent = {
  id: "evt",
  athlete_id: "x",
  event_date: (() => {
    const d = new Date(TODAY + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + 38);
    return d.toISOString().slice(0, 10);
  })(),
  name: "Ironman 70.3 Barcelona",
  priority: "A",
  sport: "triathlon",
  notes: null,
  created_by: null,
  created_at: "",
  updated_at: "",
};

export default function PreviewActual() {
  const week = weekIsos();
  const rest = SEMANA.filter((a) => a.id !== "hoy");
  const groups = groupByDate(rest);

  return (
    <div className={styles.wrap}>
      <header className={styles.pageHead}>
        <h1>Mis entrenos</h1>
      </header>

      <section className="mb-4">
        <GoalCard nextA={NEXT_A} todayIso={TODAY} />
      </section>

      <section className={styles.panel}>
        <WeekHeader
          assignments={SEMANA}
          weekIsos={week}
          targetTss={420}
          actualTss={286}
          prevWeek={{ count: 4, time_s: 14400, elev_m: 620, distance_m: 96000, tss: 245 }}
        />
        <WeekStrip
          assignments={SEMANA}
          weekIsos={week}
          todayIso={TODAY}
          filterDate={null}
        />
      </section>

      <section className={styles.focus}>
        <div className={styles.focusHead}>
          <span className={styles.focusEyebrow}>En foco · Hoy</span>
        </div>
        <HeroCard a={HOY} todayIso={TODAY} />
      </section>

      <div className={styles.timelineLabel}>Toda la semana</div>
      <div className={styles.timeline}>
        {groups.map(([date, items]) => {
          const rel = relativeDay(date, TODAY);
          return (
            <div key={date} className={`${styles.node} ${date === TODAY ? styles.nodeToday : ""}`}>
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
        })}
      </div>

      <div className={styles.timelineLabel} style={{ marginTop: 24 }}>
        Estado «hecho» (con feedback y Strava)
      </div>
      <HeroCard a={HOY_HECHO} todayIso={TODAY} />
    </div>
  );
}
