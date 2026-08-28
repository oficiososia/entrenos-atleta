import type { AthleteAssignment } from "@/lib/athlete/queries";
import {
  dayNum,
  monthName,
  parseIso,
  relativeDay,
  WEEKDAY_LONG_FROM_MONDAY,
} from "@/lib/athlete/agenda";
import { describeSteps } from "@/lib/workouts/describe";
import {
  zoneColor as zoneTokenColor,
  zoneFgColor,
} from "@/lib/design/tokens";
import {
  flattenStructure,
  zoneColor,
  zoneHeight,
} from "@/lib/workouts/profile";
import {
  formatDistance,
  formatDuration,
  formatHR,
  formatPercent,
} from "@/lib/strava/format";
import { formatRest, formatStrengthDose } from "@/lib/athlete/strength";
import { Badge } from "@/components/ui/badge";

import {
  COMPLIANCE_LABEL,
  COMPLIANCE_TONE,
  DISCIPLINE_GLOW,
  FeedbackTags,
  SportTile,
  StatusActions,
  StravaLink,
  statusBadge,
} from "./_shared";
import { FeedbackDisclosure } from "./feedback-disclosure";

import styles from "./agenda.module.css";

/* ────────────────────────────────────────────────────────  HeroProfile */
/**
 * Gráfico grande del perfil con gridlines horizontales por zona — distinto
 * del WorkoutProfile compacto reusado en las CompactCards. Portado de
 * /tmp/design-h9yv/.../app/hero.jsx::HeroProfile.
 */
function HeroProfile({
  structure,
  height = 150,
}: {
  structure: AthleteAssignment["structure"];
  height?: number;
}) {
  const blocks = flattenStructure(structure);
  const totalW = blocks.reduce((s, b) => s + b.weight, 0);
  if (!blocks.length || totalW <= 0) return null;
  const W = 1000;
  const padTop = 10;
  const padBottom = 16;
  const innerH = height - padTop - padBottom;
  const GAP = 2.5;
  const levels = ["Z1", "Z2", "Z3", "Z4", "Z5"];
  // Anchos y desplazamientos acumulados precomputados. No mutamos una variable
  // durante el render (regla react-hooks/immutability).
  const widths = blocks.map((b) => (b.weight / totalW) * W);
  const offsets = widths.map((_, i) =>
    widths.slice(0, i).reduce((s, ww) => s + ww, 0),
  );

  /* Etiquetas de zona FUERA del <svg>.
     El `preserveAspectRatio="none"` es deliberado y necesario para las BARRAS:
     el eje X se estira al ancho disponible (a 390px el svg mide ~314px, o sea
     un factor de ~0.31) mientras el eje Y se queda a 1.0, que es justo lo que
     hace que el perfil ocupe todo el ancho sin achatarse de alto. Pero ese
     mismo escalado no uniforme se aplica también a los glifos de <text>: las
     letras salen comprimidas a la tercera parte de su ancho e ilegibles.
     Por eso las etiquetas se pintan como una capa HTML por encima, colocada en
     PORCENTAJES sobre el mismo eje X: así las maqueta el motor de texto normal
     y nunca se deforman. La capa va `aria-hidden` porque el gráfico ya expone
     su `role="img"` + `aria-label`; no hay que leerlas dos veces. */
  const labels = blocks
    .map((b, i) => ({ b, i, w: widths[i], bx: offsets[i] }))
    .filter(
      ({ b, w }) =>
        w > 34 && !!b.zone && b.kind !== "rest" && b.kind !== "spacer",
    )
    .map(({ b, i, w, bx }) => {
      const drawW = Math.max(w - GAP, 1);
      const barTop = height - padBottom - innerH * zoneHeight(b.zone);
      return {
        key: i,
        zone: b.zone,
        // Mismo centro que tenía el <text>: (bx + drawW/2), ahora en % del eje X.
        leftPct: ((bx + drawW / 2) / W) * 100,
        // El eje Y no se escala (el svg se pinta a `height` px), así que el
        // desplazamiento va en píxeles: la línea base estaba en barTop+13 y
        // con font-size 11 / line-height 1 eso equivale a un `top` de +4.
        top: barTop + 4,
      };
    });

  return (
    <div className={styles.heroChartInner}>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Perfil del entreno planeado"
      >
        <defs>
          <pattern
            id="agenda-hero-rest"
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="5"
              stroke="var(--color-fg-subtle)"
              strokeWidth="2"
              strokeOpacity="0.5"
            />
          </pattern>
        </defs>
        {levels.map((z) => {
          const h = innerH * zoneHeight(z);
          const y = height - padBottom - h;
          return (
            <line
              key={z}
              x1={0}
              x2={W}
              y1={y}
              y2={y}
              stroke="var(--color-border)"
              strokeWidth={1}
              strokeOpacity={0.5}
              strokeDasharray="3 4"
            />
          );
        })}
        <line
          x1={0}
          x2={W}
          y1={height - padBottom + 0.5}
          y2={height - padBottom + 0.5}
          stroke="var(--color-border)"
          strokeWidth={1.5}
        />
        {blocks.map((b, i) => {
          const w = widths[i];
          const bx = offsets[i];
          if (b.kind === "spacer") {
            const cx = bx + w / 2;
            return (
              <line
                key={i}
                x1={cx}
                x2={cx}
                y1={padTop}
                y2={height - padBottom}
                stroke="var(--color-fg-subtle)"
                strokeOpacity="0.4"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            );
          }
          const h = innerH * zoneHeight(b.zone);
          const y = height - padBottom - h;
          const drawW = Math.max(w - GAP, 1);
          const isRest = b.kind === "rest";
          return (
            <g key={i}>
              <rect
                x={bx}
                y={y}
                width={drawW}
                height={h}
                fill={zoneColor(b.zone, b.kind)}
                fillOpacity={isRest ? 0.5 : 1}
                rx={2.5}
              />
              {isRest && (
                <rect
                  x={bx}
                  y={y}
                  width={drawW}
                  height={h}
                  fill="url(#agenda-hero-rest)"
                  rx={2.5}
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className={styles.heroChartLabels} aria-hidden>
        {labels.map((l) => (
          <span
            key={l.key}
            className={styles.heroChartLabel}
            style={{
              left: `${l.leftPct}%`,
              top: `${l.top}px`,
              color: zoneFgColor(l.zone),
            }}
          >
            {l.zone}
          </span>
        ))}
      </div>
    </div>
  );
}

function Target({
  label,
  value,
  zone,
}: {
  label: string;
  value: string;
  /** Si va, el valor se pinta como pastilla de zona en vez de como número. */
  zone?: string | null;
}) {
  return (
    <div className={styles.target}>
      <span className={styles.targetL}>{label}</span>
      {zone ? (
        // Relleno de zona + su tinta `--zone-*-fg`. Antes esto teñía el TEXTO
        // con `--zone-*`, que es un color de relleno: en tema claro daba
        // 1.67-2.77:1. Ver el comentario de `.targetZone` en el CSS.
        <span
          className={styles.targetZone}
          style={{
            background: zoneTokenColor(zone),
            color: zoneFgColor(zone),
          }}
        >
          {value}
        </span>
      ) : (
        <span className={`${styles.targetV} tabular-nums`}>{value}</span>
      )}
    </div>
  );
}

export function HeroCard({
  a,
  todayIso,
}: {
  a: AthleteAssignment;
  todayIso: string;
}) {
  const discipline = a.discipline_code;
  const disciplineColor = discipline
    ? DISCIPLINE_GLOW[discipline]
    : "transparent";
  const sb = statusBadge(a.status, a.compliance);
  const rel = relativeDay(a.scheduled_date, todayIso);
  const primary = a.strava_matches[0]?.activity ?? null;
  const steps = describeSteps(a.structure);

  // Zona principal = la zona más alta entre los pasos descritos
  const zoneNums = steps
    .map((s) => (s.zone ? parseInt(s.zone.replace(/\D/g, ""), 10) : 0))
    .filter((n) => n > 0);
  const mainZone = zoneNums.length ? `Z${Math.max(...zoneNums)}` : null;

  const weekdayName =
    WEEKDAY_LONG_FROM_MONDAY[
      ((parseIso(a.scheduled_date).getUTCDay() + 6) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6
    ];

  return (
    <section
      className={styles.hero}
      style={{ ["--disc" as string]: disciplineColor }}
    >
      <div className={styles.heroBg} aria-hidden />
      <div className={styles.heroTop}>
        <div className={styles.heroEyebrow}>
          <SportTile discipline={discipline} size={30} radius={9} />
          <span className={styles.heroWhen}>
            {rel ? `${rel} · ` : ""}
            {weekdayName} {dayNum(a.scheduled_date)}{" "}
            {monthName(a.scheduled_date)}
          </span>
          <Badge tone={sb.tone}>{sb.label}</Badge>
        </div>
        <div>
          <Badge
            tone={COMPLIANCE_TONE[a.compliance.kind]}
            title={
              a.compliance.pct != null
                ? `${formatPercent(a.compliance.pct)} sobre ${
                    a.compliance.basis === "distance" ? "distancia" : "tiempo"
                  } planeada`
                : undefined
            }
          >
            {COMPLIANCE_LABEL[a.compliance.kind]}
            {a.compliance.pct != null
              ? ` · ${formatPercent(a.compliance.pct)}`
              : ""}
          </Badge>
        </div>
      </div>

      <h2 className={styles.heroTitle}>{a.title}</h2>
      {a.description && <p className={styles.heroDesc}>{a.description}</p>}

      <div className={styles.heroTargets}>
        <Target
          label="Tiempo objetivo"
          value={formatDuration(a.planned?.duration_s ?? null)}
        />
        <Target
          label="Distancia"
          value={formatDistance(a.planned?.distance_m ?? null)}
        />
        <Target
          label="Zona principal"
          value={mainZone ?? "—"}
          zone={mainZone}
        />
        {primary && (
          <Target
            label="FC media (real)"
            value={formatHR(primary.average_heartrate)}
          />
        )}
      </div>

      {a.structure && (
        <div className={styles.heroChart}>
          <HeroProfile structure={a.structure} height={150} />
        </div>
      )}

      {/* FUERZA — sus ejercicios. No pasa por `steps` porque no tiene
          `structure`: ese modelo es de zonas y distancias, y una serie de
          fuerza es series × reps × %1RM. Antes de esto el atleta veía
          «Entreno» y la dosis suelta, sin saber qué ejercicio hacía. */}
      {a.strength.length > 0 && (
        <ol className={styles.strength}>
          {a.strength.map((item) => (
            <li key={item.ord} className={styles.strengthItem}>
              <span className={styles.strengthName}>
                <span className={styles.strengthOrd}>{item.ord}.</span>{" "}
                {item.name}
                {item.principal && (
                  <span className={styles.strengthPrincipal}>Principal</span>
                )}
              </span>
              <span className={styles.strengthDose}>
                {formatStrengthDose(item)}
              </span>
              <span className={styles.strengthRest}>
                Descanso {formatRest(item.rest_s)}
              </span>
              {item.note && <p className={styles.strengthNote}>{item.note}</p>}
            </li>
          ))}
        </ol>
      )}

      {steps.length > 0 && (
        <ol className={styles.steps}>
          {steps.map((st, i) => (
            <li key={i} className={styles.step}>
              <span
                className={styles.stepDot}
                style={{
                  background: st.zone
                    ? zoneTokenColor(st.zone)
                    : "var(--color-border)",
                }}
                aria-hidden
              />
              {st.reps != null && (
                <span className={`${styles.stepReps} tabular-nums`}>
                  {st.reps}×
                </span>
              )}
              <span className={styles.stepLabel}>{st.label}</span>
            </li>
          ))}
        </ol>
      )}

      {primary && (
        <div className={styles.heroStrava}>
          <StravaLink match={primary} />
        </div>
      )}

      <div className={styles.heroFb}>
        <FeedbackTags a={a} />
      </div>

      <div className={styles.heroCta}>
        <div className={styles.heroCtaForms}>
          <StatusActions a={a} variant="hero" />
        </div>
        <FeedbackDisclosure assignment={a} variant="hero" />
      </div>
    </section>
  );
}
