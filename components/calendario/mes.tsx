import Link from "next/link";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import type { CSSProperties } from "react";

import type {
  CalendarAssignment,
  CalendarComplianceKind,
  CalendarDay,
} from "@/lib/athlete/calendar";
import {
  horasMinutos,
  resumenDeLaSemana,
  type LecturaDeForma,
  type ResumenDeLaSemana,
} from "@/lib/athlete/semana-del-calendario";

import { COMPLIANCE_SWATCH } from "./compliance";
import { DISCIPLINE_LABEL, diaDelMes, etiquetaDelDia, fechaCorta } from "./dias";
import { MONTH_NAMES, WEEKDAYS } from "./labels";
import { FilasDeResumen } from "./resumen";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";
import styles from "./mes.module.css";

/**
 * mes.tsx — la vista MES del calendario (`?vista=mes`): un calendario de mes
 * de verdad, rejilla de siete columnas de lunes a domingo (petición del dueño,
 * 29-oct: «la foto de mes quiero que esté el calendario»). Sustituye a la
 * lista de semanas plegables que había.
 *
 *  · Cada día es UN enlace a `/calendario/dia/AAAA-MM-DD`. Su nombre accesible
 *    cuenta lo que hay (`etiquetaDelDia`, el mismo que la vista Semana).
 *  · Los días de los meses de al lado, en gris (se ven, porque las semanas van
 *    enteras, pero no son de este mes).
 *  · Hoy: el número sobre un círculo Noche.
 *  · En el MÓVIL la casilla es pequeña: un punto por entreno en el color de su
 *    deporte —relleno si está hecho, hueco si no— y una raya al pie con el
 *    estado del día (el color de `compliance.ts`).
 *  · De 768 px para arriba cabe la ficha: barrita del deporte, nombre corto,
 *    duración y el punto del estado; y a la izquierda la columna de la
 *    semana, «S40 · 6:40 / 8:30».
 *  · Al pie, el total del mes: hecho de planificado, y por deporte.
 *
 * Es el MISMO marcado en todos los anchos: lo que cambia lo pone el CSS
 * (`mes.module.css`), sin JS. Todas las sumas salen de `resumenDeLaSemana`
 * (puro), que vale para cualquier lista de fechas: la de una semana y la del
 * mes. Aquí no se suma nada.
 */

/** Iniciales de la cabecera en el móvil (la X es el miércoles, como en los calendarios de aquí). */
const INICIALES = ["L", "M", "X", "J", "V", "S", "D"] as const;

/** En el móvil, cuántos puntos caben antes del «+». */
const MAX_PUNTOS = 4;
/** De 768 para arriba, cuántas fichas antes del «+N». */
const MAX_FICHAS = 3;

/**
 * El estado del DÍA, para la raya del móvil: manda lo que pide más atención.
 * Lo pendiente no pinta raya (aún no hay nada que decir).
 */
const PRIORIDAD: CalendarComplianceKind[] = ["missed", "off", "partial", "sin-dato", "ok", "unplanned"];

function estadoDelDia(day: CalendarDay | undefined): CalendarComplianceKind | null {
  if (!day) return null;
  const kinds = new Set<CalendarComplianceKind>(day.assignments.map((a) => a.compliance));
  if (day.loose_activities.length > 0) kinds.add("unplanned");
  return PRIORIDAD.find((k) => kinds.has(k)) ?? null;
}

/** ¿Hay algo hecho de este entreno? Decide si su punto va relleno. */
function hecho(a: CalendarAssignment): boolean {
  return a.primary_match != null || a.status === "completed";
}

/** La duración de la ficha: lo hecho si lo hay; si no, lo puesto. */
function duracion(a: CalendarAssignment): string | null {
  const s = a.primary_match?.moving_time_s ?? a.planned?.duration_s ?? null;
  return s && s > 0 ? horasMinutos(s) : null;
}

function Punto({ disciplina, relleno }: { disciplina: string | null; relleno: boolean }) {
  return (
    <span
      className={styles.punto}
      data-disciplina={disciplina ?? undefined}
      data-hueco={relleno ? undefined : ""}
    />
  );
}

/**
 * El nombre en la casilla del mes. La casilla es estrecha y ya dice la
 * disciplina con su color: si el título es solo la disciplina («Carrera») y
 * hay tipo, se lee el TIPO («Series»), que es lo que no se ve; si no, el título
 * con su tipo («Ciclismo · RODILLO · Rodaje»), que se corta si no cabe.
 */
function nombreEnElMes(a: CalendarAssignment): string {
  const soloLaDisciplina = a.discipline_code != null && a.title === DISCIPLINE_LABEL[a.discipline_code];
  return a.tipo && soloLaDisciplina ? a.tipo : tituloConTipo(a.title, a.tipo);
}

function FichaDelMes({ a }: { a: CalendarAssignment }) {
  const d = duracion(a);
  const swatch = COMPLIANCE_SWATCH[a.compliance];
  return (
    <span className={styles.ficha} data-disciplina={a.discipline_code ?? undefined}>
      <span className={styles.fichaNombre}>{nombreEnElMes(a)}</span>
      <span className={styles.fichaPie}>
        {d ? <span className={styles.fichaDuracion}>{d}</span> : null}
        <span
          className={styles.fichaEstado}
          data-pendiente={a.compliance === "pending" ? "" : undefined}
          style={{ "--estado": swatch.color } as CSSProperties}
        />
      </span>
    </span>
  );
}

function Celda({
  date,
  weekday,
  day,
  isToday,
  fueraDelMes,
}: {
  date: string;
  weekday: string;
  day: CalendarDay | undefined;
  isToday: boolean;
  fueraDelMes: boolean;
}) {
  const entrenos = day?.assignments ?? [];
  const sueltas = day?.loose_activities ?? [];
  const estado = estadoDelDia(day);
  const puntos = [
    ...entrenos.map((a) => ({ id: a.id, disciplina: a.discipline_code, relleno: hecho(a) })),
    ...sueltas.map((s) => ({ id: `s${s.id}`, disciplina: s.discipline_code, relleno: true })),
  ];
  const sobranFichas = entrenos.length + sueltas.length - MAX_FICHAS;
  return (
    <li className={styles.celdaItem}>
      <Link
        href={`/calendario/dia/${date}`}
        transitionTypes={IR_AL_DETALLE}
        className={`pulsable pulsable-fila ${styles.celda}`}
        data-hoy={isToday || undefined}
        data-fuera={fueraDelMes || undefined}
        aria-label={etiquetaDelDia(date, weekday, day)}
        aria-current={isToday ? "date" : undefined}
      >
        <span className={styles.numero} aria-hidden>
          {diaDelMes(date)}
        </span>

        {/* Móvil: los puntos. */}
        {puntos.length > 0 ? (
          <span className={styles.puntos} aria-hidden>
            {puntos.slice(0, MAX_PUNTOS).map((p) => (
              <Punto key={p.id} disciplina={p.disciplina} relleno={p.relleno} />
            ))}
            {puntos.length > MAX_PUNTOS ? <span className={styles.mas}>+</span> : null}
          </span>
        ) : null}

        {/* De 768 para arriba: las fichas. */}
        {puntos.length > 0 ? (
          <span className={styles.fichas} aria-hidden>
            {entrenos.slice(0, MAX_FICHAS).map((a) => (
              <FichaDelMes key={a.id} a={a} />
            ))}
            {sueltas.slice(0, Math.max(0, MAX_FICHAS - entrenos.length)).map((s) => (
              <span key={`s${s.id}`} className={styles.ficha} data-disciplina={s.discipline_code ?? undefined} data-suelta="">
                <span className={styles.fichaNombre}>
                  {s.name ?? (s.discipline_code ? DISCIPLINE_LABEL[s.discipline_code] : "Actividad")}
                </span>
                <span className={styles.fichaPie}>
                  {s.moving_time_s ? <span className={styles.fichaDuracion}>{horasMinutos(s.moving_time_s)}</span> : null}
                  <span
                    className={styles.fichaEstado}
                    style={{ "--estado": COMPLIANCE_SWATCH.unplanned.color } as CSSProperties}
                  />
                </span>
              </span>
            ))}
            {sobranFichas > 0 ? <span className={styles.masFichas}>+{sobranFichas}</span> : null}
          </span>
        ) : null}

        {/* Móvil: la raya del estado del día. */}
        {estado ? (
          <span
            className={styles.raya}
            style={{ "--estado": COMPLIANCE_SWATCH[estado].color } as CSSProperties}
            aria-hidden
          />
        ) : null}
      </Link>
    </li>
  );
}

/** «6:40 / 8:30»: lo hecho en tinta y lo planificado en gris; en una semana futura, solo el plan. */
function Horas({ r }: { r: ResumenDeLaSemana }) {
  const { plan, hecho: h } = r.volumen;
  if (plan === 0 && !h) return null;
  return (
    <span className={styles.semanaHoras}>
      {h != null ? (
        <>
          <span className={styles.hecho}>{horasMinutos(h)}</span>
          {plan > 0 ? <span className={styles.plan}> / {horasMinutos(plan)}</span> : null}
        </>
      ) : (
        <span className={styles.plan}>{horasMinutos(plan)}</span>
      )}
    </span>
  );
}

function TotalDelMes({ r, mes }: { r: ResumenDeLaSemana; mes: string }) {
  const { plan, hecho: h } = r.volumen;
  if (plan === 0 && !h) return null;
  const filas = r.filas.filter((f) => f.medida === "duracion" && f.deporte !== "total" && (f.plan || f.hecho));
  return (
    <section className={styles.total} aria-label={`Total de ${mes}`}>
      <p className={styles.totalCifra}>
        <span className={styles.totalNombre}>Total de {mes}</span>
        {h != null ? (
          <span>
            <span className={styles.totalHecho}>{horasMinutos(h)}</span>
            <span className={styles.plan}>{plan > 0 ? ` de ${horasMinutos(plan)} h` : " h"}</span>
          </span>
        ) : (
          <span>
            <span className={styles.totalHecho}>{horasMinutos(plan)}</span>
            <span className={styles.plan}> h planificadas</span>
          </span>
        )}
      </p>
      {r.sesiones > 0 ? (
        <p className={styles.totalSesiones}>
          {h != null ? `${r.hechas} de ${r.sesiones} sesiones hechas` : `${r.sesiones} ${r.sesiones === 1 ? "sesión" : "sesiones"}`}
        </p>
      ) : null}
      <FilasDeResumen filas={filas} />
    </section>
  );
}

export function Mes({
  rows,
  monthPrefix,
  days,
  todayIso,
  forma,
}: {
  /** Las semanas que tocan el mes: filas de 7 fechas ISO (lunes → domingo). */
  rows: string[][];
  /** `YYYY-MM` del mes que se ve: los días de los meses de al lado, en gris. */
  monthPrefix: string;
  days: ReadonlyMap<string, CalendarDay>;
  todayIso: string;
  forma: LecturaDeForma;
}) {
  const mes = MONTH_NAMES[Number(monthPrefix.slice(5, 7)) - 1];
  const diasDelMes = rows.flat().filter((d) => d.startsWith(monthPrefix));
  const total = resumenDeLaSemana(diasDelMes, days, todayIso, forma);
  return (
    <div className={styles.mes}>
      <div className={styles.rejilla}>
        <div className={styles.cabecera} aria-hidden>
          <span className={styles.cabeceraSemana}>Sem</span>
          <span className={styles.cabeceraDias}>
            {WEEKDAYS.map((w, i) => (
              <span key={w}>
                <span className={styles.inicial}>{INICIALES[i]}</span>
                <span className={styles.abreviatura}>{w}</span>
              </span>
            ))}
          </span>
        </div>
        <ol className={styles.semanas} aria-label={`Semanas de ${mes}`}>
          {rows.map((row) => {
            const enCurso = row[0] <= todayIso && todayIso <= row[6];
            const r = resumenDeLaSemana(row, days, todayIso, forma);
            return (
              <li
                key={row[0]}
                className={styles.semana}
                aria-label={`Semana del ${fechaCorta(row[0])} al ${fechaCorta(row[6])}`}
                data-lunes={row[0]}
                data-en-curso={enCurso || undefined}
                data-tour={enCurso ? "calendario-semana-actual" : undefined}
              >
                <span className={styles.semanaCol}>
                  <span className={styles.semanaNumero}>S{r.numero}</span>
                  <Horas r={r} />
                </span>
                <ol className={styles.dias}>
                  {row.map((date, i) => (
                    <Celda
                      key={date}
                      date={date}
                      weekday={WEEKDAYS[i]}
                      day={days.get(date)}
                      isToday={date === todayIso}
                      fueraDelMes={!date.startsWith(monthPrefix)}
                    />
                  ))}
                </ol>
              </li>
            );
          })}
        </ol>
      </div>
      <TotalDelMes r={total} mes={mes} />
    </div>
  );
}
