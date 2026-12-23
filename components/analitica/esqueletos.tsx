/**
 * LOS ESQUELETOS de Analítica: huesos quietos con la caja de lo que llega (la
 * misma clase, el mismo alto), así que al cargar nada se mueve. El de «Tu
 * forma» vive aparte (`forma-esqueleto.tsx`, de cliente por su selector).
 */
import type { CSSProperties } from "react";

import s from "./analitica.module.css";

/** La cifra de una fila de la lista mientras llega. */
export function HuesoDeCifra() {
  return <span className={s.hueso} style={{ width: 148, height: 10 }} />;
}

const hueso = (ancho: number | string, alto: number, extra?: CSSProperties) => (
  <span className={s.hueso} style={{ width: ancho, height: alto, ...extra }} />
);

/** La tarjeta de la cifra grande: 48 de cifra y una frase. */
export function CifraEsqueleto({ frases = 1 }: { frases?: number }) {
  return (
    <div className={s.tarjeta} aria-hidden>
      <p className={s.cifra}>{hueso(132, 48)}</p>
      {Array.from({ length: frases }, (_, i) => (
        <p key={i} className={s.frase}>
          <span className={s.huesoTexto}>Una frase que dice en llano lo que significa</span>
        </p>
      ))}
    </div>
  );
}

/** Una tarjeta con gráfica: el título, la leyenda y el lienzo de `alto`. */
export function GraficaEsqueleto({ alto = 160, tira = 0, lectura = false }: { alto?: number; tira?: number; lectura?: boolean }) {
  return (
    <div className={s.tarjeta} aria-hidden>
      <h2 className={s.subtitulo}>
        <span className={s.huesoTexto}>El nombre de la gráfica</span>
      </h2>
      <p className={s.leyenda} data-filas="2">
        <span className={s.huesoTexto}>La leyenda con sus cifras</span>
      </p>
      <svg className={s.grafica} style={{ height: alto }} viewBox={`0 0 320 ${alto}`} preserveAspectRatio="none">
        <path
          d={`M0 ${alto * 0.15} C 60 ${alto * 0.3}, 110 ${alto * 0.55}, 170 ${alto * 0.66} S 270 ${alto * 0.8}, 320 ${alto * 0.84}`}
          className={s.lineaHueso}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className={s.ejeX} />
      {lectura ? <p className={s.lectura} /> : null}
      {tira > 0 ? (
        <ul className={s.tira} style={{ "--n": tira } as CSSProperties}>
          {Array.from({ length: tira }, (_, i) => (
            <li key={i}>
              <b>
                <span className={s.huesoTexto}>000</span>
              </b>
              <small>
                <span className={s.huesoTexto}>0 min</span>
              </small>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Una lista de datos de `filas` filas. */
export function ListaEsqueleto({ filas = 3, icono = false }: { filas?: number; icono?: boolean }) {
  return (
    <ul className={s.grupo} aria-hidden>
      {Array.from({ length: filas }, (_, i) => (
        <li key={i} className={s.dato} data-con-icono={icono || undefined}>
          {icono ? <span className={`${s.icono} ${s.hueso}`} /> : null}
          <span className={s.datoTexto}>
            <b>
              <span className={s.huesoTexto}>Un nombre</span>
            </b>
            <small>
              <span className={s.huesoTexto}>Su detalle en pequeño</span>
            </small>
          </span>
          <span className={s.datoValor}>
            <span className={s.huesoTexto}>00:00</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** «Cargando…» para el lector de pantalla. */
export function Cargando({ que }: { que: string }) {
  return (
    <p className="sr-only" role="status">
      Cargando {que}…
    </p>
  );
}
