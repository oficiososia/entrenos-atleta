import type { CSSProperties } from "react";

import type { CalendarDay } from "@/lib/athlete/calendar";
import {
  horasMinutos,
  type ResumenDeLaSemana,
} from "@/lib/athlete/semana-del-calendario";

import { DISCIPLINE_LABEL, Dia, fechaCorta } from "./dias";
import { WEEKDAYS } from "./labels";
import { FilaDeResumen, LaForma } from "./semanas";
import styles from "./semanas.module.css";

/**
 * vista-semana.tsx — la vista SEMANA del calendario (la de por defecto,
 * `?vista=semana`), tal cual la pantalla «Calendario» del handoff de Nexo:
 *
 *   1. La tarjeta de volumen: «6:40 de 8:30 h» y la barra APILADA por
 *      disciplina —cada tramo, lo hecho en ese deporte; el resto del carril, lo
 *      que falta del plan—, con su leyenda. Debajo, en pequeño, el TSS hecho /
 *      planificado y la forma del domingo (CTL · ATL · TSB), que son las mismas
 *      cifras de la columna «Semana» de la vista Mes.
 *   2. La lista de los siete días (`dias.tsx`, el mismo renglón que la vista
 *      Mes), con la fila de hoy en `--color-hoy-fila`.
 *
 * Todas las cifras salen de `resumenDeLaSemana` (puro): las de texto de sus
 * filas y las de la barra de su `volumen`, que son las mismas sumas sin pasar a
 * texto. Aquí no se suma nada.
 *
 * De 1024px para arriba la tarjeta se va a una columna a la derecha y la lista
 * se queda a la izquierda; es el mismo marcado (`semanas.module.css`).
 */

type Deporte = keyof typeof DISCIPLINE_LABEL;

function Volumen({ r }: { r: ResumenDeLaSemana }) {
  const { plan, hecho, deportes, hechoSinDeporte } = r.volumen;
  const empezada = hecho != null;
  const hechoS = hecho ?? 0;
  // El carril mide lo planificado; si se hizo MÁS, mide lo hecho y no se sale.
  const carril = Math.max(plan, hechoS);
  const tramos = empezada
    ? [
        ...deportes.map((d) => ({ clave: d.deporte as Deporte | "otro", segundos: d.hecho })),
        { clave: "otro" as const, segundos: hechoSinDeporte },
      ].filter((t) => t.segundos > 0)
    : [];
  const leyenda = deportes.filter((d) => d.plan > 0 || d.hecho > 0);
  const tss = r.filas.find((f) => f.clave === "total-tss");
  const cifra = (v: string | null) => v != null && v !== "—";
  const conTss = tss != null && (cifra(tss.plan) || cifra(tss.hecho));

  if (plan === 0 && hechoS === 0) {
    return (
      <section className={styles.volumen} aria-label="Volumen de la semana">
        <p className={styles.volumenVacio}>Sin sesiones esta semana</p>
      </section>
    );
  }

  return (
    <section className={styles.volumen} aria-label="Volumen de la semana">
      <p className={styles.volumenCifra}>
        {empezada ? (
          <>
            <span className={styles.volumenHecho}>{horasMinutos(hechoS)}</span>
            {plan > 0 ? <span className={styles.volumenPlan}> de {horasMinutos(plan)} h</span> : <span className={styles.volumenPlan}> h</span>}
          </>
        ) : (
          <>
            <span className={styles.volumenHecho}>{horasMinutos(plan)}</span>
            <span className={styles.volumenPlan}> h planificadas</span>
          </>
        )}
      </p>
      {carril > 0 ? (
        <div
          className={styles.apilada}
          role="img"
          aria-label={
            empezada
              ? `Hecho ${horasMinutos(hechoS)} de ${horasMinutos(plan)} horas planificadas`
              : `${horasMinutos(plan)} horas planificadas, sin empezar`
          }
        >
          {tramos.map((t) => (
            <span
              key={t.clave}
              className={styles.apiladaTramo}
              data-disciplina={t.clave === "otro" ? undefined : t.clave}
              style={{ width: `${(t.segundos / carril) * 100}%` } as CSSProperties}
            />
          ))}
        </div>
      ) : null}
      {leyenda.length > 0 ? (
        /* Una fila por disciplina, en columnas: nombre · hecho · / plan. */
        <ul className={styles.leyendaVolumen}>
          {leyenda.map((d) => (
            <li key={d.deporte} className={styles.leyendaItem} data-disciplina={d.deporte}>
              <span className={styles.leyendaPunto} aria-hidden />
              <span className={styles.leyendaNombre}>{DISCIPLINE_LABEL[d.deporte]}</span>
              {empezada ? (
                <>
                  <span className={`${styles.leyendaCifra} ${styles.hecho}`}>{horasMinutos(d.hecho)}</span>
                  <span className={`${styles.leyendaCifra} ${styles.plan}`}>
                    {d.plan > 0 ? `/ ${horasMinutos(d.plan)}` : ""}
                  </span>
                </>
              ) : (
                <>
                  <span className={`${styles.leyendaCifra} ${styles.plan}`}>{horasMinutos(d.plan)}</span>
                  <span className={styles.leyendaCifra} />
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {conTss || r.forma ? (
        <div className={styles.volumenPie}>
          {conTss && tss ? (
            <div className={styles.filas}>
              <FilaDeResumen fila={tss} />
            </div>
          ) : null}
          {r.forma ? <LaForma forma={r.forma} /> : null}
        </div>
      ) : null}
    </section>
  );
}

export function VistaSemana({
  dias,
  days,
  todayIso,
  resumen,
}: {
  /** Las siete fechas ISO de la semana, de lunes a domingo. */
  dias: string[];
  days: ReadonlyMap<string, CalendarDay>;
  todayIso: string;
  resumen: ResumenDeLaSemana;
}) {
  const enCurso = dias[0] <= todayIso && todayIso <= dias[6];
  return (
    <section
      className={styles.vistaSemana}
      aria-label={`Semana del ${fechaCorta(dias[0])} al ${fechaCorta(dias[6])}`}
      data-lunes={dias[0]}
      data-tour={enCurso ? "calendario-semana-actual" : undefined}
    >
      <Volumen r={resumen} />
      <ol className={styles.listaDias}>
        {dias.map((date, i) => (
          <Dia
            key={date}
            date={date}
            weekday={WEEKDAYS[i]}
            day={days.get(date)}
            isToday={date === todayIso}
          />
        ))}
      </ol>
    </section>
  );
}

/** Esqueleto de la vista Semana (la de por defecto) para `loading.tsx`. */
export function VistaSemanaSkeleton() {
  return (
    <div className={styles.vistaSemana} aria-hidden>
      <div className={`${styles.volumen} ${styles.volumenSkeleton}`} />
      <div className={`${styles.listaDias} ${styles.listaSkeleton}`} />
    </div>
  );
}
