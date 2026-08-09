/**
 * DIRECCIÓN B — «PANEL» · densidad disciplinada.
 *
 * Premisa: el atleta de este entrenador es un age-grouper serio que quiere
 * TODOS los números, pero ordenados. En vez de esconder datos, se ordenan:
 * filetes en lugar de tarjetas, cifras monoespaciadas alineadas a la derecha,
 * micro-etiquetas en versalitas, y el color reservado para dos cosas — el
 * raíl de zona y el estado. Nada más tiñe.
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
import { COMPLIANCE_LABEL, DISCIPLINE_LABEL } from "@/components/agenda/_shared";

import s from "./b.module.css";

const STATE_CLASS: Record<string, string> = {
  ok: s.stOk,
  partial: s.stPartial,
  off: s.stOff,
  missed: s.stOff,
  pending: s.stPending,
  unplanned: s.stPending,
};

function wdOf(iso: string) {
  return WEEKDAY_SHORT[(new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7];
}

/** Duración corta para celdas estrechas: «1:30», no «1h 30min». */
function shortDur(s: number): string {
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}` : `${m}m`;
}

export default function DireccionB() {
  const week = weekIsos();
  const byDate = new Map(SEMANA.map((a) => [a.scheduled_date, a]));
  const maxLoad = Math.max(
    1,
    ...week.map((iso) => byDate.get(iso)?.planned?.duration_s ?? 0),
  );
  const steps = describeSteps(HOY.structure);
  const zones = steps
    .map((x) => (x.zone ? parseInt(x.zone.replace(/\D/g, ""), 10) : 0))
    .filter((n) => n > 0);
  const mainZone = zones.length ? `Z${Math.max(...zones)}` : null;
  const rest = SEMANA.filter((a) => a.scheduled_date !== TODAY);
  const done = SEMANA.filter((a) => a.status === "completed").length;

  return (
    <>
      <DirNav current="b" />
      <div className={s.screen}>
        <header className={s.head}>
          <div>
            <span className={`${s.headWeek} ${s.num}`}>
              Semana 32 · {dayNum(week[0])}–{dayNum(week[6])} {monthName(week[6])}
            </span>
            <h1 className={s.headTitle}>
              {done}/{SEMANA.length} sesiones
            </h1>
          </div>
          <div className={s.headTss}>
            <span className={`${s.headTssV} ${s.num}`}>286/420</span>
            <span className={s.headTssL}>TSS</span>
          </div>
        </header>
        <div className={s.load}>
          <span className={s.loadFill} style={{ width: "68%" }} />
        </div>

        <div className={s.grid}>
          {week.map((iso, i) => {
            const a = byDate.get(iso);
            const secs = a?.planned?.duration_s ?? 0;
            const h = secs > 0 ? Math.max(4, (secs / maxLoad) * 22) : 0;
            return (
              <span
                key={iso}
                className={`${s.gcell} ${iso === TODAY ? s.gcellToday : ""}`}
              >
                <span className={s.gwd}>{WEEKDAY_SHORT[i]}</span>
                <span className={`${s.gnum} ${s.num}`}>{dayNum(iso)}</span>
                <span className={s.gbar}>
                  {h > 0 && (
                    <span
                      className={s.gbarFill}
                      style={{
                        height: h,
                        background: a?.discipline_code
                          ? disciplineColor(a.discipline_code)
                          : "var(--color-data-bar)",
                      }}
                    />
                  )}
                </span>
                <span className={`${s.gdur} ${s.num}`}>
                  {secs > 0 ? shortDur(secs) : "—"}
                </span>
              </span>
            );
          })}
        </div>

        {/* ── HOY, expandido en línea ── */}
        <section className={s.today}>
          <div className={s.todayHead}>
            <span
              className={s.rail}
              style={{
                background: HOY.discipline_code
                  ? disciplineColor(HOY.discipline_code)
                  : "var(--color-border)",
              }}
            />
            <div>
              <p className={s.todayWhen}>
                Hoy · {wdOf(TODAY)} {dayNum(TODAY)} {monthName(TODAY)}
                {HOY.discipline_code
                  ? ` · ${DISCIPLINE_LABEL[HOY.discipline_code]}`
                  : ""}
              </p>
              <h2 className={s.todayTitle}>{HOY.title}</h2>
            </div>
            <span className={`${s.state} ${s.stPending}`}>Pendiente</span>
          </div>
          <p className={s.todayDesc}>{HOY.description}</p>

          <div className={s.metrics}>
            <div className={s.metric}>
              <span className={s.metricL}>Tiempo</span>
              <span className={`${s.metricV} ${s.num}`}>
                {formatDuration(HOY.planned?.duration_s ?? null)}
              </span>
            </div>
            <div className={s.metric}>
              <span className={s.metricL}>Dist.</span>
              <span className={`${s.metricV} ${s.num}`}>
                {formatDistance(HOY.planned?.distance_m ?? null)}
              </span>
            </div>
            <div className={s.metric}>
              <span className={s.metricL}>Zona</span>
              <span
                className={`${s.metricZone} ${s.num}`}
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
            <div className={s.metric}>
              <span className={s.metricL}>TSS</span>
              <span className={`${s.metricV} ${s.num}`}>78</span>
            </div>
          </div>

          <Profile
            structure={HOY.structure}
            height={96}
            radius={1}
            className={s.chart}
          />

          <ol className={s.stepTable}>
            {steps.map((st, i) => (
              <li key={i} className={s.stepRow}>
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
                  {st.zone ?? "rec"}
                </span>
                <span className={`${s.stepR} ${s.num}`}>
                  {st.reps != null ? `${st.reps}×` : ""}
                </span>
                <span className={s.stepL}>{st.label}</span>
              </li>
            ))}
          </ol>

          <div className={s.todayActions}>
            <button type="button" className={s.btnPrimary}>
              <Check className="size-4" aria-hidden />
              Marcar hecho
            </button>
            <button type="button" className={s.btnGhost}>
              <SkipForward className="size-4" aria-hidden />
              Saltar
            </button>
          </div>
        </section>

        <div className={s.sectionHead}>
          <span>Resto de la semana</span>
          <span className={s.num}>{rest.length}</span>
        </div>

        {rest.map((a) => {
          const st = describeSteps(a.structure);
          const zs = st
            .map((x) => (x.zone ? parseInt(x.zone.replace(/\D/g, ""), 10) : 0))
            .filter((n) => n > 0);
          const z = zs.length ? `Z${Math.max(...zs)}` : null;
          return (
            <div key={a.id} className={s.row}>
              <span
                className={s.rail}
                style={{
                  background: a.discipline_code
                    ? disciplineColor(a.discipline_code)
                    : "var(--color-border)",
                }}
              />
              <span className={s.rowDate}>
                <span className={`${s.rowDay} ${s.num}`}>
                  {dayNum(a.scheduled_date)}
                </span>
                <span className={s.rowWd}>{wdOf(a.scheduled_date)}</span>
              </span>
              <span className={s.rowMain}>
                <span className={s.rowTitle}>{a.title}</span>
                <span className={s.rowSub}>
                  {z && (
                    <span
                      className={s.zoneTag}
                      style={{
                        background: zoneColor(z),
                        color: zoneFgColor(z),
                      }}
                    >
                      {z}
                    </span>
                  )}
                  <span className={`${s.state} ${STATE_CLASS[a.compliance.kind]}`}>
                    {COMPLIANCE_LABEL[a.compliance.kind]}
                    {a.compliance.pct != null
                      ? ` ${a.compliance.pct.toFixed(0)}%`
                      : ""}
                  </span>
                </span>
              </span>
              <span className={s.rowFigs}>
                <span className={`${s.rowDur} ${s.num}`}>
                  {formatDuration(a.planned?.duration_s ?? null)}
                </span>
                <span className={`${s.rowDist} ${s.num}`}>
                  {a.planned?.distance_m
                    ? formatDistance(a.planned.distance_m)
                    : "—"}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}
