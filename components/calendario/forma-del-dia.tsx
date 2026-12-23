"use client";

import type { PuntoDeLaPmc } from "@/components/forma/forma";
import { finDeLaSerie, hastaElDia } from "@/components/forma/serie";
import { TarjetaDeForma } from "@/components/forma/tarjeta-de-forma";

import { fechaCorta } from "./fecha";
import styles from "./agenda.module.css";

/**
 * «Tu forma» del Calendario: la tarjeta COMPARTIDA (`components/forma/`, la
 * misma que Hoy) con las seis semanas que acaban en el día elegido. Si el día
 * es futuro, acaba hoy: la tarjeta pinta lo medido, no la previsión.
 *
 * Las cifras de un día son las de ESE día en la misma serie que Hoy y
 * Analítica (`components/forma/serie`): hoy, las mismas tres; un día pasado,
 * las suyas.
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
  serie: readonly PuntoDeLaPmc[] | null;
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
  const fin = finDeLaSerie(dia, hoy);
  return (
    <TarjetaDeForma
      serie={hastaElDia(serie, dia, hoy)}
      hasta={fin === hoy ? undefined : fin}
      titulo="Tu forma"
      subtitulo={fin === hoy ? "6 semanas hasta hoy" : `6 semanas hasta el ${fechaCorta(fin)}`}
    />
  );
}
