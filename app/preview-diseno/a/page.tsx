/**
 * DIRECCIÓN A — «HOY» · enfoque total.
 *
 * Premisa: el atleta abre la app con el móvil en la mano para saber QUÉ TOCA
 * y para MARCAR QUE LO HA HECHO. Esas dos cosas ocupan la pantalla entera y
 * nada compite con ellas. La semana es una tira fina; la analítica y los
 * totales se van detrás de un toque.
 *
 * TEMPORAL — banco de direcciones. Se borra tras elegir.
 */
import { Check, SkipForward } from "lucide-react";

import { Profile } from "../_profile";
import { HOY, SEMANA, TODAY, weekIsos } from "../fixtures";
import { DirNav } from "../_nav";
import {
  dayNum,
  WEEKDAY_SHORT,
  weekdayLongFromIso,
  monthName,
} from "@/lib/athlete/agenda";
import { describeSteps } from "@/lib/workouts/describe";
import { formatDistance, formatDuration } from "@/lib/strava/format";
import { disciplineColor, zoneColor, zoneFgColor } from "@/lib/design/tokens";
import { DISCIPLINE_LABEL } from "@/components/agenda/_shared";

import s from "./a.module.css";

const DISC_OF = (a: (typeof SEMANA)[number]) => a.discipline_code;

export default function DireccionA() {
  const week = weekIsos();
  const byDate = new Map(SEMANA.map((a) => [a.scheduled_date, a]));
  const steps = describeSteps(HOY.structure);
  const zones = steps
    .map((x) => (x.zone ? parseInt(x.zone.replace(/\D/g, ""), 10) : 0))
    .filter((n) => n > 0);
  const mainZone = zones.length ? `Z${Math.max(...zones)}` : null;
  const rest = SEMANA.filter((a) => a.scheduled_date !== TODAY);

  return (
    <>
      <DirNav current="a" />
      <div className={s.screen}>
        <nav className={s.week} aria-label="Semana">
          {week.map((iso, i) => {
            const a = byDate.get(iso);
            const isToday = iso === TODAY;
            return (
              <span
                key={iso}
                className={`${s.wday} ${isToday ? s.wdayToday : ""}`}
              >
                <span className={s.wdayName}>{WEEKDAY_SHORT[i]}</span>
                <span className={s.wdayNum}>{dayNum(iso)}</span>
                {a ? (
                  <span
                    className={s.wdayDot}
                    style={{
                      background: a.discipline_code
                        ? disciplineColor(a.discipline_code)
                        : "var(--color-fg-subtle)",
                    }}
                  />
                ) : (
                  <span className={s.wdayEmpty} />
                )}
              </span>
            );
          })}
        </nav>

        <p className={s.eyebrow}>
          <span
            className={s.discDot}
            style={{ background: disciplineColor(DISC_OF(HOY)) }}
          />
          Hoy · {weekdayLongFromIso(TODAY)} {dayNum(TODAY)} {monthName(TODAY)}
          {HOY.discipline_code ? ` · ${DISCIPLINE_LABEL[HOY.discipline_code]}` : ""}
          <span className={s.eyebrowRule} />
        </p>

        <h1 className={s.title}>{HOY.title}</h1>
        <p className={s.intent}>{HOY.description}</p>

        <div className={s.figures}>
          <div className={s.figure}>
            <span className={s.figureLabel}>Tiempo</span>
            <span className={s.figureValue}>
              {formatDuration(HOY.planned?.duration_s ?? null)}
            </span>
          </div>
          <div className={s.figure}>
            <span className={s.figureLabel}>Distancia</span>
            <span className={s.figureValue}>
              {formatDistance(HOY.planned?.distance_m ?? null)}
            </span>
          </div>
          <div className={s.figure}>
            <span className={s.figureLabel}>Zona</span>
            <span
              className={s.figureZone}
              style={
                mainZone
                  ? {
                      background: zoneColor(mainZone),
                      color: zoneFgColor(mainZone),
                    }
                  : {
                      background: "var(--color-surface-2)",
                      color: "var(--color-fg-muted)",
                    }
              }
            >
              {mainZone ?? "—"}
            </span>
          </div>
        </div>

        <Profile structure={HOY.structure} height={128} className={s.chart} />

        <ol className={s.steps}>
          {steps.map((st, i) => (
            <li key={i} className={s.step}>
              <span
                className={s.stepZone}
                style={
                  st.zone
                    ? {
                        background: zoneColor(st.zone),
                        color: zoneFgColor(st.zone),
                      }
                    : {
                        background: "var(--color-surface-2)",
                        color: "var(--color-fg-muted)",
                      }
                }
              >
                {st.zone ?? "rec"}
              </span>
              {st.reps != null && (
                <span className={s.stepReps}>{st.reps}×</span>
              )}
              <span className={s.stepLabel}>{st.label}</span>
            </li>
          ))}
        </ol>

        <p className={s.sectionLabel}>Resto de la semana</p>
        <ul className={s.rest}>
          {rest.map((a) => (
            <li key={a.id}>
              <span className={s.restItem}>
                <span className={s.restDate}>
                  <span className={s.restDay}>{dayNum(a.scheduled_date)}</span>
                  <span className={s.restWd}>
                    {
                      WEEKDAY_SHORT[
                        (new Date(a.scheduled_date + "T12:00:00Z").getUTCDay() +
                          6) %
                          7
                      ]
                    }
                  </span>
                </span>
                <span className={s.restMain}>
                  <span className={s.restTitle}>{a.title}</span>
                  <span className={s.restMeta}>
                    {formatDuration(a.planned?.duration_s ?? null)}
                    {a.planned?.distance_m
                      ? ` · ${formatDistance(a.planned.distance_m)}`
                      : ""}
                  </span>
                </span>
                {a.status === "completed" ? (
                  <span className={s.restDone}>
                    <Check className="size-3.5" aria-hidden />
                  </span>
                ) : (
                  <span className={s.restPending} />
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className={s.actions}>
        <div className={s.actionsInner}>
          <button type="button" className={s.primary}>
            <Check className="size-5" aria-hidden />
            Hecho
          </button>
          <button type="button" className={s.secondary}>
            <SkipForward className="size-4" aria-hidden />
            Saltar
          </button>
        </div>
      </div>
    </>
  );
}
