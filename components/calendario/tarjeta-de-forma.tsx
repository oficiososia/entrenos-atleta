"use client";

import { useId } from "react";

import { fechaCorta } from "./fecha";
import {
  cifraDeLaForma,
  fraseDeLaForma,
  momentoDeLaForma,
  ventanaDeLaForma,
  type PuntoDeLaForma,
} from "./forma";
import styles from "./agenda.module.css";

/**
 * «Tu forma», al final de la agenda del Calendario (dirección A del mockup,
 * con la gráfica de B, que es lo que recomendaba su NOTAS.md): Forma, Fatiga y
 * Frescura del día elegido, cinco semanas hacia atrás y dos de previsión con
 * el plan, una frase que explica el momento y «Qué es cada número».
 *
 * La gráfica: barras de frescura (TSB) sobre la raya del cero —neutras;
 * ámbar solo con mucha carga y verde cuando estás fresco (en Nexo el ámbar y
 * el latón se parecen: pintarlas todas de ámbar las confundía con la forma)— y las líneas de forma (CTL, latón) y
 * fatiga (ATL, gris). Lo posterior a hoy es previsión: discontinuo y más claro.
 * Las cifras y la marca siguen al día que se elige en la rejilla.
 *
 * Es un SVG con `role="img"` y su descripción: la tabla de cifras ya la tienen
 * las tres casillas de arriba, que son texto.
 */

const ANCHO = 320;
const ALTO = 112;

function Grafica({ serie, dia, hoy }: { serie: readonly PuntoDeLaForma[]; dia: string; hoy: string }) {
  const { puntos, corte, elegido } = ventanaDeLaForma(serie, dia, hoy);
  if (puntos.length < 2) return null;
  const valores = puntos.flatMap((p) => [p.ctl, p.atl, p.tsb, 0]);
  const lo = Math.min(...valores) - 4;
  const hi = Math.max(...valores) + 4;
  const X = (i: number) => 4 + (i * (ANCHO - 8)) / (puntos.length - 1);
  const Y = (v: number) => ALTO - 4 - ((v - lo) * (ALTO - 8)) / (hi - lo);
  const cero = Y(0);
  const tramo = (k: "ctl" | "atl", a: number, b: number) =>
    a > b || a < 0
      ? ""
      : puntos
          .slice(a, b + 1)
          .map((p, j) => `${j ? "L" : "M"}${X(a + j).toFixed(1)} ${Y(p[k]).toFixed(1)}`)
          .join(" ");
  const ultimo = puntos.length - 1;
  // Sin tramo real (todo es previsión) la línea entera va discontinua.
  const real = corte;
  const desdePrevision = Math.max(0, corte);
  const barra = Math.max(1.6, Math.min(4.4, ((ANCHO - 8) / puntos.length) * 0.62));
  return (
    <svg
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      className={styles.formaGrafica}
      role="img"
      aria-label={`Forma, fatiga y frescura de las cinco semanas anteriores y las dos siguientes; marcado el ${fechaCorta(dia)}`}
      preserveAspectRatio="none"
    >
      {puntos.map((p, i) => {
        const y = Y(p.tsb);
        const m = momentoDeLaForma(p.tsb);
        return (
          <rect
            key={p.f}
            x={(X(i) - barra / 2).toFixed(1)}
            y={Math.min(y, cero).toFixed(1)}
            width={barra.toFixed(1)}
            height={Math.max(0.5, Math.abs(cero - y)).toFixed(1)}
            className={styles.formaBarra}
            data-momento={m}
            data-prevision={i > corte || undefined}
          />
        );
      })}
      <path d={`M4 ${cero.toFixed(1)}H${ANCHO - 4}`} className={styles.formaCero} />
      <path d={tramo("atl", 0, real)} className={styles.formaAtl} />
      <path d={tramo("atl", desdePrevision, ultimo)} className={styles.formaAtl} data-prevision="" />
      <path d={tramo("ctl", 0, real)} className={styles.formaCtl} />
      <path d={tramo("ctl", desdePrevision, ultimo)} className={styles.formaCtl} data-prevision="" />
      {elegido >= 0 ? (
        <>
          <path d={`M${X(elegido).toFixed(1)} 2V${ALTO}`} className={styles.formaMarcaLinea} />
          {/* Un trazo de largo cero con punta redonda: con el SVG estirado
              (`preserveAspectRatio="none"`) un <circle> sería un óvalo. */}
          <path d={`M${X(elegido).toFixed(1)} ${Y(puntos[elegido].ctl).toFixed(1)}h0`} className={styles.formaMarca} />
          <path d={`M${X(elegido).toFixed(1)} ${Y(puntos[elegido].ctl).toFixed(1)}h0`} className={styles.formaMarcaCentro} />
        </>
      ) : null}
    </svg>
  );
}

export function TarjetaDeForma({
  serie,
  dia,
  hoy,
}: {
  /** El PMC del rango, o `null` si no se pudo leer (no es lo mismo que «sin datos»). */
  serie: readonly PuntoDeLaForma[] | null;
  dia: string;
  hoy: string;
}) {
  const glosa = useId();
  if (serie == null) {
    return (
      <section className={`${styles.tarjeta} ${styles.forma}`} aria-labelledby={`${glosa}-t`}>
        <h2 id={`${glosa}-t`} className={styles.formaTitulo}>
          Tu forma
        </h2>
        <p className={styles.formaNota}>No hemos podido leer tu carga ahora. Vuelve a intentarlo en un rato.</p>
      </section>
    );
  }
  const p = serie.find((x) => x.f === dia) ?? null;
  const prevision = dia > hoy;
  const frase = p ? fraseDeLaForma(p.tsb, prevision) : null;
  const aprox = prevision ? "≈ " : "";
  return (
    <section className={`${styles.tarjeta} ${styles.forma}`} aria-labelledby={`${glosa}-t`}>
      <div className={styles.formaCabecera}>
        <h2 id={`${glosa}-t`} className={styles.formaTitulo}>
          Tu forma
        </h2>
        <span className={styles.formaFecha}>
          {prevision ? "previsión al " : "a "}
          {fechaCorta(dia)}
        </span>
      </div>
      {p ? (
        <>
          <dl className={styles.formaCifras}>
            <div className={styles.formaCifra}>
              <dt>
                Forma <abbr title="Carga crónica">CTL</abbr>
              </dt>
              <dd>
                {aprox}
                {cifraDeLaForma(p.ctl)}
              </dd>
            </div>
            <div className={styles.formaCifra}>
              <dt>
                Fatiga <abbr title="Carga aguda">ATL</abbr>
              </dt>
              <dd>
                {aprox}
                {cifraDeLaForma(p.atl)}
              </dd>
            </div>
            <div className={styles.formaCifra} data-momento={momentoDeLaForma(p.tsb)}>
              <dt>
                Frescura <abbr title="Balance de carga">TSB</abbr>
              </dt>
              <dd>
                {aprox}
                {cifraDeLaForma(p.tsb)}
              </dd>
            </div>
          </dl>
          <Grafica serie={serie} dia={dia} hoy={hoy} />
          <ul className={styles.formaLeyenda} aria-hidden>
            <li data-serie="ctl">Forma</li>
            <li data-serie="atl">Fatiga</li>
            <li data-serie="tsb">Frescura</li>
            <li data-serie="prevision">Previsión</li>
          </ul>
          {frase ? (
            <p className={styles.formaFrase}>
              <b>{frase.titular}</b> {frase.texto}
            </p>
          ) : null}
        </>
      ) : (
        <p className={styles.formaNota}>
          {serie.length === 0
            ? "Aún no hay carga con la que calcular tu forma: llegará con tus primeras actividades."
            : "Ese día queda fuera de lo que podemos calcular."}
        </p>
      )}
      <details className={styles.formaGlosa}>
        <summary className="pulsable">Qué es cada número</summary>
        <dl>
          <div>
            <dt>Forma.</dt> <dd>Tu carga media de las últimas seis semanas. Sube despacio.</dd>
          </div>
          <div>
            <dt>Fatiga.</dt> <dd>La de los últimos siete días. Sube y baja rápido.</dd>
          </div>
          <div>
            <dt>Frescura.</dt> <dd>Forma menos fatiga. En negativo estás cargando; en positivo, descansado.</dd>
          </div>
        </dl>
      </details>
    </section>
  );
}

/** El esqueleto de la tarjeta, con su forma: cabecera, tres casillas y la gráfica. */
export function TarjetaDeFormaEsqueleto() {
  return (
    <div className={`${styles.tarjeta} ${styles.forma}`} aria-hidden>
      <span className={`esqueleto ${styles.esqLinea}`} style={{ width: "40%" }} />
      <div className={styles.formaCifras}>
        <span className={`esqueleto ${styles.esqCifra}`} />
        <span className={`esqueleto ${styles.esqCifra}`} />
        <span className={`esqueleto ${styles.esqCifra}`} />
      </div>
      <span className={`esqueleto ${styles.esqGrafica}`} />
    </div>
  );
}
