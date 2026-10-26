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
  type ResumenDeLaSemana,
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
 * «Semana» (fechas, número, sesiones, CTL · ATL · TSB y hecho / planificado
 * con su barra) y a la derecha los siete días con la ficha de cada entreno.
 *
 * Lo del entrenador que aquí NO está, porque el atleta no edita su plan:
 * duplicar / copiar / exportar la semana, el objetivo de TSS, «tuya», y las
 * acciones de cada ficha (hecho, saltar, copiar, borrar) y el «+ Añadir».
 * Lo que hay en su lugar: el estado de CUMPLIMIENTO de cada entreno (el mismo
 * color que la leyenda, `compliance.ts`) y lo hecho al lado de lo puesto.
 *
 * ── MÓVIL PRIMERO ──────────────────────────────────────────────────────────
 * Ocho columnas no caben en un teléfono. Por debajo de 1024 px las semanas
 * son UNA lista agrupada (como Perfil o Ajustes): cada semana, una línea
 * —fechas · número · sesiones · hechas— que se despliega con su flecha; la
 * abierta enseña PRIMERO sus siete días apilados (un renglón por día, fichas a
 * todo el ancho) y DESPUÉS el resumen compacto. De 1024 px para arriba, la
 * fila de ocho columnas del entrenador: la cabecera y el resumen en la
 * columna izquierda, los días a la derecha. Es el MISMO marcado y el orden lo
 * pone la rejilla de `semanas.module.css`, sin `useMediaQuery` ni JS.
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

/** «5–11 oct» si la semana no cambia de mes; «28 sep – 4 oct» si cambia. */
function rangoCorto(lunes: string, domingo: string): string {
  if (lunes.slice(0, 7) === domingo.slice(0, 7)) return `${diaDelMes(lunes)}–${fechaCorta(domingo)}`;
  return `${fechaCorta(lunes)} – ${fechaCorta(domingo)}`;
}

function conSigno(v: number): string {
  const r = Math.round(v);
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
}

/** «Sin dato» en una cifra del resumen (`null` o «—»): no se pinta. */
function conDato(v: string | null): v is string {
  return v != null && v !== "—";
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
/* La cabecera y el resumen de la semana                                      */
/* -------------------------------------------------------------------------- */

/**
 * La línea de la semana: fechas, número y «6 sesiones · 3 hechas». Es lo único
 * que se ve de una semana plegada, así que cabe en UNA línea a 390 px.
 */
function CabeceraDeSemana({
  r,
  dias,
  hoy,
  enCurso,
}: {
  r: ResumenDeLaSemana;
  dias: string[];
  hoy: string;
  enCurso: boolean;
}) {
  return (
    <div className={styles.semanaCabecera} data-en-curso={enCurso || undefined}>
      <span className={styles.semanaFechas}>{rangoCorto(dias[0], dias[6])}</span>
      <span className={styles.semanaNumero}>S{r.numero}</span>
      <span className={styles.sesiones}>
        {r.sesiones === 0 ? (
          "Sin sesiones"
        ) : (
          <>
            <span className={styles.cifra}>{r.sesiones}</span> {r.sesiones === 1 ? "sesión" : "sesiones"}
            {dias[0] <= hoy ? (
              <>
                <span className={styles.sep} aria-hidden>
                  ·
                </span>
                <span className={styles.hechas}>
                  <span className={styles.cifra}>{r.hechas}</span> {r.hechas === 1 ? "hecha" : "hechas"}
                </span>
              </>
            ) : null}
          </>
        )}
      </span>
    </div>
  );
}

/** CTL · ATL · TSB del domingo. Sin dato no se pinta: nada de tres «—». */
function LaForma({ forma }: { forma: FormaDeLaSemana }) {
  const valores: Array<[string, string]> = [
    ["CTL", String(Math.round(forma.ctl))],
    ["ATL", String(Math.round(forma.atl))],
    ["TSB", conSigno(forma.tsb)],
  ];
  return (
    <dl
      className={styles.forma}
      data-prevista={forma.prevista || undefined}
      title={forma.prevista ? "Previsión: la semana aún no ha acabado" : undefined}
    >
      {valores.map(([nombre, valor]) => (
        <div key={nombre} className={styles.formaItem}>
          <dt className={styles.formaNombre}>{nombre}</dt>
          <dd className={styles.formaValor}>{forma.prevista ? `≈${valor}` : valor}</dd>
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

/** Una fila «hecho / planificado» con su barra: lo hecho delante y en fuerte. */
function FilaDeResumen({ fila }: { fila: FilaDelResumen }) {
  const fraccion = fila.fraccion;
  const hecho = conDato(fila.hecho) ? fila.hecho : null;
  const plan = conDato(fila.plan) ? fila.plan : null;
  return (
    <div
      className={styles.fila}
      data-resumen-fila={fila.clave}
      data-total={fila.deporte === "total" || undefined}
    >
      <EtiquetaDeFila fila={fila} />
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
      <span className={styles.filaCifras}>
        {hecho ? <span className={styles.hecho}>{hecho}</span> : null}
        {hecho && plan ? <span className={styles.barra}>/</span> : null}
        {plan ? <span className={styles.plan}>{plan}</span> : null}
        {fila.unidad ? <span className={styles.unidad}>{fila.unidad}</span> : null}
      </span>
    </div>
  );
}

function ResumenDeSemana({ r, enCurso }: { r: ResumenDeLaSemana; enCurso: boolean }) {
  // Una fila sin ninguna cifra (p. ej. el TSS sin plan ni dato) no ocupa sitio.
  const filas = r.filas.filter((f) => conDato(f.plan) || conDato(f.hecho));
  return (
    <div className={styles.resumen} data-en-curso={enCurso || undefined}>
      {r.forma ? <LaForma forma={r.forma} /> : null}
      {filas.length > 0 ? (
        <div className={styles.filas}>
          {filas.map((f) => (
            <FilaDeResumen key={f.clave} fila={f} />
          ))}
        </div>
      ) : null}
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
      <span className={styles.fichaPie}>
        {plan || hecho ? (
          <span className={styles.fichaVolumen}>
            {plan ? <span>{plan}</span> : null}
            {hecho ? <span className={styles.hecho}>→ {hecho}</span> : null}
          </span>
        ) : null}
        <span className={styles.estado} style={{ "--estado": swatch.color } as CSSProperties}>
          <span className={styles.estadoPunto} aria-hidden />
          {swatch.label}
          {a.compliance_pct != null ? ` ·00a0${Math.round(a.compliance_pct)}00a0%` : ""}
        </span>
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
      <span className={styles.fichaPie}>
        {v ? (
          <span className={styles.fichaVolumen}>
            <span className={styles.hecho}>{v}</span>
          </span>
        ) : null}
        <span className={styles.estado} style={{ "--estado": swatch.color } as CSSProperties}>
          <span className={`${styles.estadoPunto} ${styles.estadoPuntoSuelto}`} aria-hidden />
          {swatch.label}
        </span>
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
      {visibles.map((row) => {
        const enCurso = row[0] <= todayIso && todayIso <= row[6];
        const r = resumenDeLaSemana(row, days, todayIso, forma);
        return (
          <SemanaPlegable
            key={row[0]}
            abierta={enCurso}
            tour={enCurso ? "calendario-semana-actual" : undefined}
            etiqueta={`Semana del ${fechaCorta(row[0])} al ${fechaCorta(row[6])}`}
            lunes={row[0]}
          >
            <CabeceraDeSemana r={r} dias={row} hoy={todayIso} enCurso={enCurso} />
            {/* Los días ANTES que el resumen: en el móvil es lo que se mira
                primero. En escritorio la rejilla los pone a la derecha. */}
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
            <ResumenDeSemana r={r} enCurso={enCurso} />
          </SemanaPlegable>
        );
      })}
    </div>
  );
}

/** Esqueleto de la misma forma (lista de semanas en móvil, fila en escritorio) para `loading.tsx`. */
export function SemanasSkeleton({ semanas = 4 }: { semanas?: number }) {
  return (
    <div className={styles.semanas} aria-hidden>
      {Array.from({ length: semanas }, (_, i) => (
        <div key={i} className={`${styles.semana} ${styles.semanaSkeleton}`} />
      ))}
    </div>
  );
}
