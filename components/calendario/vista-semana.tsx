import type { CSSProperties, ReactNode } from "react";

import type { CalendarDay } from "@/lib/athlete/calendar";
import {
  horasMinutos,
  type CumplidoDelDeporte,
  type ResumenDeLaSemana,
} from "@/lib/athlete/semana-del-calendario";

import Link from "next/link";
import { Download } from "lucide-react";

import { EnviarAlReloj } from "@/components/intervals-icu/enviar-al-reloj";
import { buttonClassName } from "@/components/ui/button-clases";
import type { ResumenDelDia } from "@/lib/meteo/resumen-del-dia";

import { disciplineColor } from "@/lib/design/tokens";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";

import { DISCIPLINE_LABEL, Dia, diaDelMes, etiquetaDelDia, fechaCorta } from "./dias";
import { DIA_LARGO, INICIALES, WEEKDAYS } from "./labels";
import { FilaDeResumen, LaForma } from "./resumen";
import { SemanaPasada } from "./semana-pasada";
import { TiraDeDias, TiraDeDiasEsqueleto, type DiaDeLaTira } from "./tira-de-dias";
import styles from "./semanas.module.css";

/**
 * vista-semana.tsx — la vista SEMANA del calendario (la de por defecto,
 * `?vista=semana`), con la dirección Amanecer (bocetos, «Calendario»):
 *
 *   0. La tira de los siete días sobre el cielo (`tira-de-dias.tsx`, la misma de Hoy).
 *   1. La lista de los siete días (`dias.tsx`), en una tarjeta de vidrio: la
 *      raya de la disciplina en cada ficha y su estado.
 *   2. La tarjeta de volumen: «6:40 de 8:30 h» y la barra APILADA por
 *      disciplina —cada tramo, lo hecho en ese deporte; el resto del carril, lo
 *      que falta del plan—, con su leyenda. Debajo, en pequeño, el TSS hecho /
 *      planificado y la forma del domingo (CTL · ATL · TSB), que son las mismas
 *      piezas del resumen que el total de la vista Mes (`resumen.tsx`).
 *      Y, si queda algo por hacer, «Enviar la semana al reloj» (`EnviarAlReloj`).
 *   3. En la semana en curso, «La semana pasada» con lo cumplido por deporte
 *      (`semana-pasada.tsx`).
 *
 * Todas las cifras salen de `resumenDeLaSemana` (puro): las de texto de sus
 * filas y las de la barra de su `volumen`, que son las mismas sumas sin pasar a
 * texto. Aquí no se suma nada.
 *
 * De 1200px para arriba el volumen y la semana pasada se van a una columna a
 * la derecha y la lista se queda a la izquierda, sin la tira (la lista ya
 * enseña la semana entera); es el mismo marcado (`semanas.module.css`).
 */

type Deporte = keyof typeof DISCIPLINE_LABEL;

const ORDEN: DisciplineCode[] = ["natacion", "ciclismo", "carrera"];

/**
 * Los siete días para `<TiraDeDias>`: cada uno abre su detalle, con un punto
 * por deporte (entrenos y actividades sueltas, una vez cada uno y en el orden
 * de siempre) y lo mismo que dice su renglón de la lista a quien no lo ve.
 */
function diasDeLaTira(dias: string[], days: ReadonlyMap<string, CalendarDay>, todayIso: string): DiaDeLaTira[] {
  return dias.map((date, i) => {
    const day = days.get(date);
    const hay = new Set<DisciplineCode>();
    for (const a of day?.assignments ?? []) if (a.discipline_code) hay.add(a.discipline_code);
    for (const act of day?.loose_activities ?? []) if (act.discipline_code) hay.add(act.discipline_code);
    return {
      iso: date,
      inicial: INICIALES[i],
      numero: diaDelMes(date),
      hoy: date === todayIso,
      colores: ORDEN.filter((d) => hay.has(d)).map(disciplineColor),
      etiqueta: etiquetaDelDia(date, DIA_LARGO[i], day),
      href: `/calendario/dia/${date}`,
      transitionTypes: IR_AL_DETALLE,
      actual: date === todayIso,
    };
  });
}

/**
 * Lo que queda de la semana para el reloj: de hoy (o del lunes, si aún no ha
 * empezado) al domingo, si en esos días queda algún entreno por hacer. Lo
 * pasado no se manda. `null` = no hay nada que ofrecer.
 */
export function rangoParaElReloj(
  dias: string[],
  days: ReadonlyMap<string, CalendarDay>,
  hoy: string,
): { desde: string; hasta: string; primero: string } | null {
  const domingo = dias[6];
  if (domingo < hoy) return null;
  const desde = dias[0] > hoy ? dias[0] : hoy;
  // El primer día con algo por hacer: ahí lleva «Descargar para mi reloj».
  const primero = dias.find(
    (d) => d >= desde && (days.get(d)?.assignments ?? []).some((a) => a.status === "planned"),
  );
  return primero ? { desde, hasta: domingo, primero } : null;
}

export function Volumen({
  r,
  alReloj,
  relojAutomatico,
}: {
  r: ResumenDeLaSemana;
  alReloj: { desde: string; hasta: string; primero: string } | null;
  relojAutomatico: boolean;
}) {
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
      <section className={`vidrio ${styles.volumen}`} aria-label="Volumen de la semana">
        <p className={styles.volumenVacio}>Sin sesiones esta semana</p>
      </section>
    );
  }

  return (
    <section className={`vidrio ${styles.volumen}`} aria-label="Volumen de la semana">
      <span className="rotulo m-0" aria-hidden>
        Volumen
      </span>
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
      {/* La semana entera al reloj (lo de un día va en la tarjeta de su entreno). */}
      {/* Sin reloj automático (lib/intervals-icu/reloj-automatico.ts) no se
          manda nada: en su sitio, al día del siguiente entreno, que tiene su
          «Descargar para mi reloj» (el fichero es de una sesión, no de la semana). */}
      {alReloj && !relojAutomatico ? (
        <Link
          href={`/calendario/dia/${alReloj.primero}`}
          className={buttonClassName({ variant: "tertiary", size: "sm", className: styles.volumenReloj })}
          aria-label={`Descargar para mi reloj: abre el ${fechaCorta(alReloj.primero)}, el siguiente entreno`}
        >
          <Download className="size-4" aria-hidden />
          Descargar para mi reloj
        </Link>
      ) : null}
      {alReloj && relojAutomatico ? (
        <EnviarAlReloj
          desde={alReloj.desde}
          hasta={alReloj.hasta}
          texto="Enviar la semana al reloj"
          ariaLabel={`Enviar al reloj los entrenos del ${fechaCorta(alReloj.desde)} al ${fechaCorta(alReloj.hasta)}`}
          className={styles.volumenReloj}
        />
      ) : null}
    </section>
  );
}

export function VistaSemana({
  dias,
  days,
  todayIso,
  resumen,
  semanaPasada = null,
  tiempo = {},
  vacio = null,
  relojAutomatico = false,
}: {
  /** El interruptor del reloj automático: «Enviar la semana al reloj» o, apagado, «Descargar para mi reloj». */
  relojAutomatico?: boolean;
  /** Las siete fechas ISO de la semana, de lunes a domingo. */
  dias: string[];
  days: ReadonlyMap<string, CalendarDay>;
  todayIso: string;
  resumen: ResumenDeLaSemana;
  /** Lo cumplido por deporte de la semana anterior; solo en la semana en curso. */
  semanaPasada?: CumplidoDelDeporte[] | null;
  /** El tiempo de los días que caen en la previsión (`components/meteo/tiempo-de-la-semana.tsx`). */
  tiempo?: Readonly<Record<string, ResumenDelDia>>;
  /**
   * Semana sin nada (21-dic-2026): el aviso del vacío («Sin entrenos esta
   * semana», con cuándo sigue el plan) va EN EL SITIO del volumen. Antes
   * salían los dos —«Sin sesiones esta semana» a la derecha y el aviso debajo
   * de la lista—, que decían lo mismo. En el móvil y la tablet sube a debajo
   * de la tira, antes de la lista (`semanas.module.css`, «Semana vacía»).
   */
  vacio?: ReactNode;
}) {
  const enCurso = dias[0] <= todayIso && todayIso <= dias[6];
  return (
    <section
      className={styles.vistaSemana}
      aria-label={`Semana del ${fechaCorta(dias[0])} al ${fechaCorta(dias[6])}`}
      data-lunes={dias[0]}
      data-tour={enCurso ? "calendario-semana-actual" : undefined}
      data-vacia={vacio ? "" : undefined}
    >
      <TiraDeDias dias={diasDeLaTira(dias, days, todayIso)} className={styles.tira} />
      <ol className={`vidrio ${styles.listaDias}`}>
        {dias.map((date, i) => (
          <Dia
            key={date}
            date={date}
            weekday={WEEKDAYS[i]}
            day={days.get(date)}
            isToday={date === todayIso}
            tiempo={tiempo[date] ?? null}
          />
        ))}
      </ol>
      <div className={styles.lateral}>
        {vacio ? (
          <div className={styles.vacio}>{vacio}</div>
        ) : (
          <Volumen r={resumen} alReloj={rangoParaElReloj(dias, days, todayIso)} relojAutomatico={relojAutomatico} />
        )}
        {semanaPasada ? <SemanaPasada deportes={semanaPasada} /> : null}
      </div>
    </section>
  );
}

/** Esqueleto de la vista Semana (la de por defecto) para `loading.tsx`. */
export function VistaSemanaSkeleton() {
  return (
    <div className={styles.vistaSemana} aria-hidden>
      <TiraDeDiasEsqueleto className={styles.tira} />
      <div className={`vidrio esqueleto ${styles.listaDias} ${styles.listaSkeleton}`} />
      <div className={styles.lateral}>
        <div className={`vidrio esqueleto ${styles.volumen} ${styles.volumenSkeleton}`} />
      </div>
    </div>
  );
}
