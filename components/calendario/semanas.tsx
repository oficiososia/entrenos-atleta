import type { CalendarDay } from "@/lib/athlete/calendar";
import {
  resumenDeLaSemana,
  type FilaDelResumen,
  type FormaDeLaSemana,
  type LecturaDeForma,
  type ResumenDeLaSemana,
} from "@/lib/athlete/semana-del-calendario";
import { SportIcon } from "@/components/icons/sport";

import { DISCIPLINE_LABEL, Dia, fechaCorta, rangoCorto } from "./dias";
import { SemanaPlegable } from "./semana-plegable";
import { WEEKDAYS } from "./labels";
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
 * Es la vista MES del calendario (`?vista=mes`); la vista por defecto, Semana,
 * es `vista-semana.tsx`. El renglón de cada día y sus fichas son de las dos
 * (`dias.tsx`).
 *
 * Presentación pura salvo el resumen, que calcula `resumenDeLaSemana` (puro).
 */

function conSigno(v: number): string {
  const r = Math.round(v);
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
}

/** «Sin dato» en una cifra del resumen (`null` o «—»): no se pinta. */
function conDato(v: string | null): v is string {
  return v != null && v !== "—";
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
export function LaForma({ forma }: { forma: FormaDeLaSemana }) {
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
export function FilaDeResumen({ fila }: { fila: FilaDelResumen }) {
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

export function ResumenDeSemana({ r, enCurso }: { r: ResumenDeLaSemana; enCurso: boolean }) {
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
