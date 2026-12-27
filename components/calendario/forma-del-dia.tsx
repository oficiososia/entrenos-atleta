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
 * Si puede faltar algo después de un día (`sinDatosDesde`), la tarjeta acaba en
 * él: un día posterior enseña ese, y lo dice.
 *
 * Quien la llama le da el PMC del rango (`null` = no se pudo leer, que se
 * dice; no es lo mismo que «sin datos», que no pinta nada), el día elegido y
 * hoy.
 */
export function FormaDelDia({
  serie,
  dia,
  hoy,
  sinDatosDesde = null,
}: {
  serie: readonly PuntoDeLaPmc[] | null;
  dia: string;
  hoy: string;
  sinDatosDesde?: string | null;
}) {
  if (serie == null) {
    return (
      <section className={`${styles.tarjeta} ${styles.forma}`} aria-label="Tu forma">
        <p className={styles.formaNota}>No hemos podido leer tu carga ahora. Vuelve a intentarlo en un rato.</p>
      </section>
    );
  }
  if (sinDatosDesde && dia > sinDatosDesde) {
    return <TarjetaDeForma serie={hastaElDia(serie, sinDatosDesde, hoy)} titulo="Tu forma" sinDatosDesde={sinDatosDesde} />;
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
