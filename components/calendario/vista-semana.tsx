import type { CSSProperties } from "react";

import type { CalendarDay } from "@/lib/athlete/calendar";
import { horasMinutos, type ResumenDeLaSemana } from "@/lib/athlete/semana-del-calendario";

import Link from "next/link";
import { Download } from "lucide-react";

import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { EnviarAlReloj } from "@/components/intervals-icu/enviar-al-reloj";
import { buttonClassName } from "@/components/ui/button-clases";

import { DISCIPLINE_LABEL, fechaCorta } from "./dias";
import { FilaDeResumen, LaForma } from "./resumen";
import styles from "./semanas.module.css";

/**
 * vista-semana.tsx — las piezas de la semana que usa la agenda del Calendario
 * (`semana-de-la-agenda.tsx`): la tarjeta de volumen («6:40 de 8:30 h» con la
 * barra APILADA por disciplina, el TSS y la forma del domingo, y «Enviar la
 * semana al reloj») y `rangoParaElReloj`, lo que queda de la semana por
 * mandar. Las cifras salen de `resumenDeLaSemana` (puro): aquí no se suma nada.
 * (La vista Semana entera de antes se fue con la agenda nueva, 23-dic.)
 */

type Deporte = keyof typeof DISCIPLINE_LABEL;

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
        <EntradaDeTrazos
          como="div"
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
              data-trazo="barra"
              data-disciplina={t.clave === "otro" ? undefined : t.clave}
              style={{ width: `${(t.segundos / carril) * 100}%` } as CSSProperties}
            />
          ))}
        </EntradaDeTrazos>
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
