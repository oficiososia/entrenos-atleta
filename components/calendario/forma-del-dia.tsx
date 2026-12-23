"use client";

import { TarjetaDeForma } from "@/components/forma/tarjeta-de-forma";

import { fechaCorta } from "./fecha";
import styles from "./agenda.module.css";

/** Un día del PMC tal como lo pasa la página del Calendario. */
export interface PuntoDeLaForma {
  /** `AAAA-MM-DD`. */
  f: string;
  ctl: number;
  atl: number;
  tsb: number;
}

/**
 * «Tu forma» del Calendario: la tarjeta COMPARTIDA (`components/forma/`, la
 * misma que Hoy) con las seis semanas que acaban en el día elegido. Si el día
 * es futuro, acaba hoy: la tarjeta pinta lo medido, no la previsión.
 *
 * Quien la llama le da el PMC del rango (`null` = no se pudo leer, que se
 * dice; no es lo mismo que «sin datos», que no pinta nada), el día elegido y
 * hoy.
 */
export function FormaDelDia({
  serie,
  dia,
  hoy,
}: {
  serie: readonly PuntoDeLaForma[] | null;
  dia: string;
  hoy: string;
}) {
  if (serie == null) {
    return (
      <section className={`${styles.tarjeta} ${styles.forma}`} aria-label="Tu forma">
        <p className={styles.formaNota}>No hemos podido leer tu carga ahora. Vuelve a intentarlo en un rato.</p>
      </section>
    );
  }
  const fin = dia <= hoy ? dia : hoy;
  const hasta = serie.filter((p) => p.f <= fin).map((p) => ({ date: p.f, ctl: p.ctl, atl: p.atl, tsb: p.tsb }));
  return (
    <TarjetaDeForma
      serie={hasta}
      titulo="Tu forma"
      subtitulo={fin === hoy ? "6 semanas hasta hoy" : `6 semanas hasta el ${fechaCorta(fin)}`}
    />
  );
}
