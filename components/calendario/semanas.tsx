import Link from "next/link";
import type { CSSProperties } from "react";

import type {
  CalendarActivity,
  CalendarAssignment,
  CalendarDay,
} from "@/lib/athlete/calendar";
import {
  horasMinutos,
  resumenDeLaSemana,
  type FilaDelResumen,
  type FormaDeLaSemana,
  type LecturaDeForma,
} from "@/lib/athlete/semana-del-calendario";
import { formatNumber } from "@/lib/format";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { SportIcon } from "@/components/icons/sport";

import { COMPLIANCE_SWATCH } from "./compliance";
import { SemanaPlegable } from "./semana-plegable";
import { MONTH_NAMES, WEEKDAYS } from "./labels";
import styles from "./semanas.module.css";

/**
 * semanas.tsx — el calendario del atleta EN SEMANAS, con el formato del
 * calendario del atleta de entrenos-online (`microcycle-grid.tsx` +
 * `resumen-de-la-semana.tsx`): FILAS = SEMANAS; a la izquierda la columna
 * «Semana» (número, fechas, sesiones, CTL · ATL · TSB y planificado / hecho
 * con su barra) y a la derecha los siete días con la ficha de cada entreno.
 *
 * Lo del entrenador que aquí NO está, porque el atleta no edita su plan:
 * duplicar / copiar / exportar la semana, el objetivo de TSS, «tuya», y las
 * acciones de cada ficha (hecho, saltar, copiar, borrar) y el «+ Añadir».
 * Lo que hay en su lugar: el estado de CUMPLIMIENTO de cada entreno (el mismo
 * color que la leyenda, `compliance.ts`) y lo hecho al lado de lo puesto.
 *
 * ── MÓVIL PRIMERO ──────────────────────────────────────────────────────────
 * Ocho columnas no caben en un teléfono (el entrenador las desplaza en
 * horizontal a partir de 900 px). Aquí, por debajo de 1024 px, cada semana es
 * una TARJETA: arriba su resumen (las filas en dos columnas) y debajo sus
 * siete días APILADOS, un renglón por día con sus fichas a todo el ancho —
 * el nombre del entreno se lee entero, sin desplazar nada—. De 1024 px para
 * arriba, la fila de ocho columnas del entrenador. Es el MISMO marcado: lo
 * cambia el CSS (`semanas.module.css`), sin `useMediaQuery` ni JS.
 *
 * Cada día es UN enlace a `/calendario/dia/AAAA-MM-DD`, donde vive el detalle
 * y las acciones; las fichas de dentro no son enlaces (nada de enlaces
 * anidados), y el nombre accesible del día cuenta lo que hay en él.
 *
 * Presentación pura salvo el resumen, que calcula `resumenDeLaSemana` (puro).
 */

const DISCIPLINE_LABEL = {
  natacion: "Natación",
  ciclismo: "Ciclismo",
  carrera: "Carrera",
} as const;

function diaDelMes(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** «28 sep»: día y mes abreviado. */
function fechaCorta(iso: string): string {
  return `${diaDelMes(iso)} ${MONTH_NAMES[Number(iso.slice(5, 7)) - 1].slice(0, 3)}`;
}

function conSigno(v: number): string {
  const r = Math.round(v);
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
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

/* -------------------------------------------------------------------------- */
/* La columna «Semana»                                                        */
/* -------------------------------------------------------------------------- */

function LaForma({ forma }: { forma: FormaDeLaSemana | null }) {
  const valores: Array<[string, string]> = forma
    ? [
        ["CTL", String(Math.round(forma.ctl))],
        ["ATL", String(Math.round(forma.atl))],
        ["TSB", conSigno(forma.tsb)],
      ]
    : [
        ["CTL", "—"],
        ["ATL", "—"],
        ["TSB", "—"],
      ];
  return (
    <dl
      className={styles.forma}
      data-prevista={forma?.prevista || undefined}
      title={forma?.prevista ? "Previsión: la semana aún no ha acabado" : undefined}
    >
      {valores.map(([nombre, valor]) => (
        <div key={nombre} className={styles.formaItem}>
          <dt className={styles.formaNombre}>{nombre}</dt>
          <dd className={styles.formaValor}>
            {forma?.prevista && valor !== "—" ? `≈${valor}` : valor}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function EtiquetaDeFila({ fila }: { fila: FilaDelResumen }) {
  if (fila.deporte === "total") {
    return <span className={styles.filaEtiqueta}>{fila.medida === "tss" ? "TSS" : "Total"}</span>;
  }
  return (
    <span
      className={styles.filaIcono}
      data-disciplina={fila.deporte}
      role="img"
      aria-label={`${DISCIPLINE_LABEL[fila.deporte]}${fila.medida === "distancia" ? ", distancia" : ""}`}
    >
      <SportIcon discipline={fila.deporte} className="size-3.5" aria-hidden />
    </span>
  );
}

function FilaDeResumen({ fila }: { fila: FilaDelResumen }) {
  const fraccion = fila.fraccion;
  return (
    <div className={styles.fila} data-resumen-fila={fila.clave}>
      <div className={styles.filaLinea}>
        <EtiquetaDeFila fila={fila} />
        <span className={styles.filaCifras}>
          <span className={styles.plan}>{fila.plan ?? "—"}</span>
          {fila.hecho != null ? (
            <>
              <span className={styles.barra} aria-hidden>
                /
              </span>
              <span className={styles.hecho}>{fila.hecho}</span>
            </>
          ) : null}
          {fila.unidad ? <span className={styles.plan}>{fila.unidad}</span> : null}
        </span>
      </div>
      {fraccion != null ? (
        <div
          role="meter"
          aria-label={`${Math.round(fraccion * 100)} % de lo planificado`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.min(fraccion, 1) * 100)}
          className={styles.medidor}
        >
          <div
            className={styles.medidorRelleno}
            data-disciplina={fila.deporte}
            style={{ width: `${Math.min(fraccion, 1) * 100}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function ColumnaSemana({
  dias,
  porFecha,
  hoy,
  forma,
}: {
  dias: string[];
  porFecha: ReadonlyMap<string, CalendarDay>;
  hoy: string;
  forma: LecturaDeForma;
}) {
  const r = resumenDeLaSemana(dias, porFecha, hoy, forma);
  const enCurso = dias[0] <= hoy && hoy <= dias[6];
  return (
    <div className={styles.resumen} data-en-curso={enCurso || undefined}>
      <div className={styles.resumenCabecera}>
        <span className={styles.semanaNumero}>Sem {r.numero}</span>
        <span className={styles.semanaFechas}>
          {fechaCorta(dias[0])}–{fechaCorta(dias[6])}
        </span>
      </div>
      <p className={styles.sesiones}>
        <span className={styles.cifra}>{r.sesiones}</span> {r.sesiones === 1 ? "sesión" : "sesiones"}
        {r.sesiones > 0 && dias[0] <= hoy ? (
          <>
            {" · "}
            <span className={styles.hechas}>
              {r.hechas} {r.hechas === 1 ? "hecha" : "hechas"}
            </span>
          </>
        ) : null}
      </p>
      <LaForma forma={r.forma} />
      <div className={styles.filas}>
        {r.filas.map((f) => (
          <FilaDeResumen key={f.clave} fila={f} />
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Los días y sus fichas                                                      */
/* -------------------------------------------------------------------------- */

function FichaDeEntreno({ a }: { a: CalendarAssignment }) {
  const swatch = COMPLIANCE_SWATCH[a.compliance];
  const plan = volumen(a.planned?.duration_s, a.planned?.distance_m, a.discipline_code);
  const hecho = a.primary_match
    ? volumen(a.primary_match.moving_time_s, a.primary_match.distance_m, a.primary_match.discipline_code ?? a.discipline_code)
    : null;
  return (
    <span className={styles.ficha} data-disciplina={a.discipline_code ?? undefined}>
      <span className={styles.fichaTitulo}>
        {a.discipline_code ? (
          <SportIcon discipline={a.discipline_code} className={styles.fichaIcono} aria-hidden />
        ) : null}
        <span className={styles.fichaNombre}>{a.title}</span>
      </span>
      {plan || hecho ? (
        <span className={styles.fichaVolumen}>
          {plan ? <span>{plan}</span> : null}
          {hecho ? <span className={styles.hecho}>→ {hecho}</span> : null}
        </span>
      ) : null}
      <span
        className={styles.estado}
        style={{ "--estado": swatch.color, "--estado-fondo": swatch.tint } as CSSProperties}
      >
        <span className={styles.estadoPunto} aria-hidden />
        {swatch.label}
        {a.compliance_pct != null ? ` · ${Math.round(a.compliance_pct)} %` : ""}
      </span>
    </span>
  );
}

function FichaSuelta({ act }: { act: CalendarActivity }) {
  const swatch = COMPLIANCE_SWATCH.unplanned;
  const v = volumen(act.moving_time_s, act.distance_m, act.discipline_code);
  const nombre =
    act.name ?? (act.discipline_code ? DISCIPLINE_LABEL[act.discipline_code] : "Actividad");
  return (
    <span className={`${styles.ficha} ${styles.fichaSuelta}`} data-disciplina={act.discipline_code ?? undefined}>
      <span className={styles.fichaTitulo}>
        {act.discipline_code ? (
          <SportIcon discipline={act.discipline_code} className={styles.fichaIcono} aria-hidden />
        ) : null}
        <span className={styles.fichaNombre}>{nombre}</span>
      </span>
      {v ? (
        <span className={styles.fichaVolumen}>
          <span className={styles.hecho}>{v}</span>
        </span>
      ) : null}
      <span
        className={styles.estado}
        style={{ "--estado": swatch.color, "--estado-fondo": swatch.tint } as CSSProperties}
      >
        <span className={`${styles.estadoPunto} ${styles.estadoPuntoSuelto}`} aria-hidden />
        {swatch.label}
      </span>
    </span>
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

function Dia({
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

export function Semanas({
  rows,
  monthPrefix,
  days,
  todayIso,
  forma,
}: {
  /** Filas de 7 fechas ISO (lunes → domingo) tal cual las da `buildMonthGrid`. */
  rows: string[][];
  /** `YYYY-MM` del mes que se ve: los días de los meses de al lado, apagados. */
  monthPrefix: string;
  days: ReadonlyMap<string, CalendarDay>;
  todayIso: string;
  forma: LecturaDeForma;
}) {
  // `buildMonthGrid` da SIEMPRE 6 filas; las que caen enteras fuera del mes sobran.
  const visibles = rows.filter((row) => row.some((d) => d.startsWith(monthPrefix)));
  return (
    <div className={styles.semanas}>
      <div className={styles.cabecera} aria-hidden>
        <span className={styles.cabeceraSemana}>Semana</span>
        <span className={styles.cabeceraDias}>
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </span>
      </div>
      {visibles.map((row) => (
        <SemanaPlegable
          key={row[0]}
          abierta={row[0] <= todayIso && todayIso <= row[6]}
          tour={row[0] <= todayIso && todayIso <= row[6] ? "calendario-semana-actual" : undefined}
          etiqueta={`Semana del ${fechaCorta(row[0])} al ${fechaCorta(row[6])}`}
          lunes={row[0]}
        >
          <ColumnaSemana dias={row} porFecha={days} hoy={todayIso} forma={forma} />
          <ol className={styles.dias}>
            {row.map((date, i) => (
              <Dia
                key={date}
                date={date}
                weekday={WEEKDAYS[i]}
                day={days.get(date)}
                isToday={date === todayIso}
                fueraDelMes={!date.startsWith(monthPrefix)}
              />
            ))}
          </ol>
        </SemanaPlegable>
      ))}
    </div>
  );
}

/** Esqueleto de la misma forma (tarjeta en móvil, fila en escritorio) para `loading.tsx`. */
export function SemanasSkeleton({ semanas = 4 }: { semanas?: number }) {
  return (
    <div className={styles.semanas} aria-hidden>
      {Array.from({ length: semanas }, (_, i) => (
        <div key={i} className={`${styles.semana} ${styles.semanaSkeleton}`} />
      ))}
    </div>
  );
}
