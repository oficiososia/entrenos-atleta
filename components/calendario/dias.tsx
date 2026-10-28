import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import type {
  CalendarActivity,
  CalendarAssignment,
  CalendarDay,
} from "@/lib/athlete/calendar";
import { horasMinutos } from "@/lib/athlete/semana-del-calendario";
import { formatNumber } from "@/lib/format";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { Badge } from "@/components/ui/badge";

import { COMPLIANCE_SWATCH, type ComplianceSwatch } from "./compliance";
import { MONTH_NAMES } from "./labels";
import styles from "./semanas.module.css";

/**
 * dias.tsx — el renglón de UN día del calendario y las fichas de lo que hay en
 * él. Lo pintan las dos vistas: la vista Semana (`vista-semana.tsx`, la lista
 * de siete días del handoff de Nexo) y la vista Mes (`semanas.tsx`, cada
 * semana desplegada en el móvil y su celda en la rejilla de escritorio). Es el
 * MISMO marcado en las dos: lo que cambia en la rejilla lo pone el CSS
 * (`.semana .dia` en `semanas.module.css`).
 *
 * Cada día es UN enlace a `/calendario/dia/AAAA-MM-DD`, donde vive el detalle
 * y las acciones; las fichas de dentro no son enlaces (nada de enlaces
 * anidados), y el nombre accesible del día cuenta lo que hay en él.
 *
 * La ficha (handoff, «Pantallas → Calendario»): cuadradito de la disciplina +
 * título 15/600, la meta en 14 y el chip de estado a la derecha.
 */

export const DISCIPLINE_LABEL = {
  natacion: "Natación",
  ciclismo: "Ciclismo",
  carrera: "Carrera",
} as const;

export function diaDelMes(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** «28 sep»: día y mes abreviado. */
export function fechaCorta(iso: string): string {
  return `${diaDelMes(iso)} ${MONTH_NAMES[Number(iso.slice(5, 7)) - 1].slice(0, 3)}`;
}

/** «5–11 oct» si la semana no cambia de mes; «28 sep – 4 oct» si cambia. */
export function rangoCorto(lunes: string, domingo: string): string {
  if (lunes.slice(0, 7) === domingo.slice(0, 7)) return `${diaDelMes(lunes)}–${fechaCorta(domingo)}`;
  return `${fechaCorta(lunes)} – ${fechaCorta(domingo)}`;
}

/** La natación se cuenta SIEMPRE en metros («3200 m», no «3,2 km»), como en la piscina. */
function distancia(m: number, disciplina: DisciplineCode | null = null): string {
  if (m < 1000 || disciplina === "natacion") return `${formatNumber(Math.round(m))} m`;
  const k = m / 1000;
  return `${formatNumber(k, k >= 100 ? 0 : 1)} km`;
}

/** «1:30 · 10 km» (o «0:52 · 3200 m» nadando): lo que se puede decir de un volumen, o `null`. */
function volumen(
  segundos: number | null | undefined,
  metros: number | null | undefined,
  disciplina: DisciplineCode | null,
): string | null {
  const partes: string[] = [];
  if (segundos && segundos > 0) partes.push(horasMinutos(segundos));
  if (metros && metros > 0) partes.push(distancia(metros, disciplina));
  return partes.length > 0 ? partes.join(" · ") : null;
}

/** El chip de estado: píldora tintada, punto de 6px en su color y el nombre. */
function Estado({
  swatch,
  pct,
  suelto = false,
}: {
  swatch: ComplianceSwatch;
  pct?: number | null;
  suelto?: boolean;
}) {
  return (
    // Sin el punto de `Badge`: este lleva el suyo, rayado si no estaba prescrito.
    <Badge
      tone={swatch.tone}
      punto={false}
      className={styles.estado}
      style={{ "--estado": swatch.color } as CSSProperties}
    >
      <span className={`${styles.estadoPunto}${suelto ? ` ${styles.estadoPuntoSuelto}` : ""}`} aria-hidden />
      {swatch.label}
      {pct != null ? ` · ${Math.round(pct)} %` : ""}
    </Badge>
  );
}

function Ficha({
  disciplina,
  titulo,
  meta,
  estado,
  suelta = false,
}: {
  disciplina: DisciplineCode | null;
  titulo: string;
  meta: ReactNode;
  estado: ReactNode;
  suelta?: boolean;
}) {
  return (
    <span
      className={`${styles.ficha}${suelta ? ` ${styles.fichaSuelta}` : ""}`}
      data-disciplina={disciplina ?? undefined}
    >
      <span className={styles.fichaTitulo}>
        <span className={styles.fichaCuadro} aria-hidden />
        <span className={styles.fichaNombre}>{titulo}</span>
      </span>
      {meta ? <span className={styles.fichaMeta}>{meta}</span> : null}
      {estado}
    </span>
  );
}

function FichaDeEntreno({ a }: { a: CalendarAssignment }) {
  const plan = volumen(a.planned?.duration_s, a.planned?.distance_m, a.discipline_code);
  const hecho = a.primary_match
    ? volumen(
        a.primary_match.moving_time_s,
        a.primary_match.distance_m,
        a.primary_match.discipline_code ?? a.discipline_code,
      )
    : null;
  return (
    <Ficha
      disciplina={a.discipline_code}
      titulo={a.title}
      meta={
        plan || hecho ? (
          <>
            {plan ? <span>{plan}</span> : null}
            {hecho ? <span className={styles.hecho}>→ {hecho}</span> : null}
          </>
        ) : null
      }
      estado={<Estado swatch={COMPLIANCE_SWATCH[a.compliance]} pct={a.compliance_pct} />}
    />
  );
}

function FichaSuelta({ act }: { act: CalendarActivity }) {
  const v = volumen(act.moving_time_s, act.distance_m, act.discipline_code);
  const nombre =
    act.name ?? (act.discipline_code ? DISCIPLINE_LABEL[act.discipline_code] : "Actividad");
  return (
    <Ficha
      suelta
      disciplina={act.discipline_code}
      titulo={nombre}
      meta={v ? <span className={styles.hecho}>{v}</span> : null}
      estado={<Estado swatch={COMPLIANCE_SWATCH.unplanned} suelto />}
    />
  );
}

/** Nombre accesible del día: la fecha y lo que hay, que es lo que se ve. */
function etiquetaDelDia(date: string, weekday: string, day: CalendarDay | undefined): string {
  const head = `${weekday} ${diaDelMes(date)} de ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]}`;
  const entrenos = day?.assignments ?? [];
  const sueltas = day?.loose_activities ?? [];
  if (entrenos.length === 0 && sueltas.length === 0) return `${head} · descanso`;
  const partes = entrenos.map((a) => `${a.title} (${COMPLIANCE_SWATCH[a.compliance].label})`);
  if (sueltas.length > 0) {
    partes.push(sueltas.length === 1 ? "1 actividad sin plan" : `${sueltas.length} actividades sin plan`);
  }
  return `${head} · ${partes.join(", ")}`;
}

export function Dia({
  date,
  weekday,
  day,
  isToday,
  fueraDelMes = false,
}: {
  date: string;
  weekday: string;
  day: CalendarDay | undefined;
  isToday: boolean;
  fueraDelMes?: boolean;
}) {
  const entrenos = day?.assignments ?? [];
  const sueltas = day?.loose_activities ?? [];
  const vacio = entrenos.length === 0 && sueltas.length === 0;
  const clase = [
    styles.dia,
    isToday ? styles.diaHoy : "",
    fueraDelMes ? styles.diaFuera : "",
    vacio ? styles.diaVacio : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={styles.diaItem}>
      <Link
        href={`/calendario/dia/${date}`}
        className={clase}
        aria-label={etiquetaDelDia(date, weekday, day)}
        aria-current={isToday ? "date" : undefined}
      >
        <span className={styles.diaCabecera} aria-hidden>
          <span className={styles.diaSemana}>{weekday}</span>
          <span className={styles.diaNumero}>{diaDelMes(date)}</span>
        </span>
        <span className={styles.fichas} aria-hidden>
          {vacio ? <span className={styles.descanso}>Descanso</span> : null}
          {entrenos.map((a) => (
            <FichaDeEntreno key={a.id} a={a} />
          ))}
          {sueltas.map((act) => (
            <FichaSuelta key={`s${act.id}`} act={act} />
          ))}
        </span>
      </Link>
    </li>
  );
}
