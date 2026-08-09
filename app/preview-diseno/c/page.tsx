/**
 * DIRECCIÓN C — «DORSAL» · editorial deportivo.
 *
 * Premisa: la app tiene que dar ganas de entrenar. El entreno del día se
 * presenta como un cartel: campo de color de disciplina a sangre, título en
 * display grande, el perfil de intensidad como gráfico protagonista y el
 * estado como un sello. Es la más ruidosa de las tres, y la que más se
 * recuerda.
 *
 * TEMPORAL — banco de direcciones. Se borra tras elegir.
 */
import { Check, SkipForward } from "lucide-react";

import { Profile } from "../_profile";
import { HOY, SEMANA, TODAY, weekIsos } from "../fixtures";
import { DirNav } from "../_nav";
import { dayNum, WEEKDAY_SHORT, monthName } from "@/lib/athlete/agenda";
import { describeSteps } from "@/lib/workouts/describe";
import { formatDistance, formatDuration } from "@/lib/strava/format";
import { disciplineColor, zoneColor, zoneFgColor } from "@/lib/design/tokens";
import { DISCIPLINE_LABEL } from "@/components/agenda/_shared";

import s from "./c.module.css";

function wdOf(iso: string) {
  return WEEKDAY_SHORT[(new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7];
}

/** Tinta legible sobre el campo sólido de disciplina (los tres son claros). */
const DISC_FG = "#0f172a";

export default function DireccionC() {
  const week = weekIsos();
  const byDate = new Map(SEMANA.map((a) => [a.scheduled_date, a]));
  const steps = describeSteps(HOY.structure);
  const zones = steps
    .map((x) => (x.zone ? parseInt(x.zone.replace(/\D/g, ""), 10) : 0))
    .filter((n) => n > 0);
  const mainZone = zones.length ? `Z${Math.max(...zones)}` : null;
  const rest = SEMANA.filter((a) => a.scheduled_date !== TODAY);

  const disc = HOY.discipline_code;

  return (
    <>
      <DirNav current="c" />
      <div
        className={s.screen}
        style={{
          ["--disc" as string]: disc
            ? disciplineColor(disc)
            : "var(--color-fg-subtle)",
          ["--disc-fg" as string]: DISC_FG,
        }}
      >
        <header className={s.band}>
          <p className={s.kicker}>
            {disc && (
              <span className={s.kickerDisc}>{DISCIPLINE_LABEL[disc]}</span>
            )}
            <span className={s.kickerWhen}>
              Hoy · {wdOf(TODAY)} {dayNum(TODAY)} {monthName(TODAY)}
            </span>
          </p>
          <h1 className={s.title}>{HOY.title}</h1>
          <span className={s.stamp}>Pendiente</span>
        </header>

        <div className={s.figures}>
          <div className={s.fig}>
            <span className={s.figL}>Tiempo</span>
            <span className={s.figV}>
              {formatDuration(HOY.planned?.duration_s ?? null)}
            </span>
          </div>
          <div className={s.fig}>
            <span className={s.figL}>Distancia</span>
            <span className={s.figV}>
              {formatDistance(HOY.planned?.distance_m ?? null)}
            </span>
          </div>
          <div className={s.fig}>
            <span className={s.figL}>Zona</span>
            <span
              className={s.figZone}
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

        <div className={s.chartWrap}>
          <div className={s.chartLabel}>
            <span>Perfil de intensidad</span>
            <span>{steps.length} bloques</span>
          </div>
          <Profile structure={HOY.structure} height={168} radius={4} />
        </div>

        <p className={s.intent}>{HOY.description}</p>

        <ol className={s.steps}>
          {steps.map((st, i) => (
            <li key={i} className={s.step}>
              <span
                className={s.stepZ}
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
                {st.zone ?? "REC"}
              </span>
              <span className={s.stepBody}>
                {st.reps != null && (
                  <span className={s.stepReps}>{st.reps}×</span>
                )}
                <span className={s.stepLabel}>{st.label}</span>
              </span>
            </li>
          ))}
        </ol>

        <div className={s.cta}>
          <button type="button" className={s.ctaPrimary}>
            <Check className="size-5" aria-hidden />
            Marcar hecho
          </button>
          <button type="button" className={s.ctaGhost} aria-label="Saltar">
            <SkipForward className="size-5" aria-hidden />
          </button>
        </div>

        <div className={s.weekHead}>
          <span>Tu semana</span>
          <span>
            {SEMANA.filter((a) => a.status === "completed").length}/
            {SEMANA.length}
          </span>
        </div>
        <div className={s.week}>
          {week.map((iso, i) => {
            const a = byDate.get(iso);
            return (
              <span
                key={iso}
                className={`${s.wcell} ${iso === TODAY ? s.wcellToday : ""}`}
              >
                <span className={s.wwd}>{WEEKDAY_SHORT[i]}</span>
                <span className={s.wnum}>{dayNum(iso)}</span>
                <span
                  className={s.wdisc}
                  style={{
                    background: a
                      ? a.discipline_code
                        ? disciplineColor(a.discipline_code)
                        : "var(--color-fg-subtle)"
                      : "var(--color-border-subtle)",
                  }}
                />
              </span>
            );
          })}
        </div>

        <ul className={s.list}>
          {rest.map((a) => (
            <li
              key={a.id}
              style={{
                ["--disc" as string]: a.discipline_code
                  ? disciplineColor(a.discipline_code)
                  : "var(--color-border)",
              }}
            >
              <span className={s.item}>
                <span className={s.itemDate}>
                  <span className={s.itemDay}>{dayNum(a.scheduled_date)}</span>
                  <span className={s.itemWd}>{wdOf(a.scheduled_date)}</span>
                </span>
                <span className={s.itemMain}>
                  <span className={s.itemTitle}>{a.title}</span>
                  <span className={s.itemMeta}>
                    {formatDuration(a.planned?.duration_s ?? null)}
                    {a.planned?.distance_m
                      ? ` · ${formatDistance(a.planned.distance_m)}`
                      : ""}
                  </span>
                </span>
                <span
                  className={`${s.itemMark} ${
                    a.status === "completed" ? s.markOk : s.markPending
                  }`}
                >
                  {a.status === "completed" ? "Hecho" : "—"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
