import { ArrowUp } from "lucide-react";

import type { CeldaComparada, Comparativa } from "@/lib/meteo/comparativa";

import { TARJETA } from "./cielo";
import { IconoDelTiempoColor } from "./icono-del-tiempo";
import styles from "./comparativa.module.css";

/**
 * LA TABLA COMPARATIVA de una ruta (`/tiempo/comparar/[fecha]`), en sus dos
 * formas (decisión del 1-nov-2026: en el móvil, nada a lo ancho):
 *   · en el MÓVIL, una fila por HORA y una columna por SITIO (de 2 a 4
 *     columnas estrechas que caben a 390 px sin desplazarse), con los nombres
 *     pegados arriba al bajar;
 *   · desde 768 px, una fila por sitio y una columna por hora útil.
 * Cada celda, igual en las dos: el icono y la temperatura; el % y los mm de
 * lluvia SOLO si llueve (en azul, con la celda teñida); el viento (flecha
 * hacia donde va, media y racha) SOLO si es relevante —con su línea reservada
 * en todas las celdas si alguna la trae, para que las filas tengan un alto
 * regular—; en la cabecera del móvil, el nombre y el resumen corto
 * («Seco», «Llueve 14–18»; el largo, para el lector de pantalla); y la raya fina verde de lo
 * seco —a la izquierda en el móvil, arriba en el ancho—, continua entre horas
 * secas seguidas como en la tira. Todo llega hecho de `comparativa()`
 * (`lib/meteo/comparativa.ts`); aquí solo se pinta.
 *
 * Tablas de verdad (`<table>` con cabeceras de fila y de columna), cada celda
 * con su `aria-label` completo; la que no toca a ese ancho está con
 * `display: none` (fuera del árbol accesible). Sin hooks.
 */
export function TablaComparativa({ c, titulo }: { c: Comparativa; titulo: string }) {
  // Las filas, todas del mismo alto: cada línea (el %, los mm, el viento) se
  // reserva en TODAS las celdas si alguna de la tabla la trae.
  const todas = c.filas.flatMap((f) => f.celdas).filter((x): x is CeldaComparada => x != null);
  const huecos: Huecos = {
    pct: todas.some((x) => x.lluviaPct != null),
    mm: todas.some((x) => x.lluviaMm != null),
    viento: todas.some((x) => x.viento != null),
  };
  return (
    <>
      {/* Móvil: horas a lo alto, sitios en columnas. */}
      <div className={`${TARJETA} ${styles.marco} ${styles.soloMovil}`}>
        <table className={styles.vertical} data-estrecha={c.filas.length >= 4 || undefined}>
          <caption className="sr-only">{titulo}</caption>
          <colgroup>
            <col className={styles.colHora} />
            {c.filas.map((f) => (
              <col key={f.nombre} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={`vidrio-pastilla ${styles.esquinaVertical}`}>
                <span className="sr-only">Hora</span>
              </th>
              {c.filas.map((f) => (
                <th key={f.nombre} scope="col" className={`vidrio-pastilla ${styles.sitioArriba}`}>
                  <span className={styles.sitioNombre}>{f.nombre}</span>
                  <span className={styles.sitioCorto} data-tipo={f.corto.tipo} aria-hidden>
                    {f.corto.texto}
                  </span>
                  <span className="sr-only">, {f.resumen}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.columnas.map((col, j) => (
              <tr key={col.clave}>
                <th scope="row" className={styles.horaIzquierda}>
                  {col.hora}
                </th>
                {c.filas.map((f) => (
                  <Celda key={f.nombre} celda={f.celdas[j]} huecos={huecos} vacia={`${f.nombre}, ${col.hora}:00: sin dato`} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* iPad y escritorio: sitios en filas, horas en columnas. */}
      <div className={`${TARJETA} ${styles.marco} ${styles.marcoAncho} ${styles.soloAncho}`}>
        <table className={styles.horizontal} style={{ "--columnas": c.columnas.length } as React.CSSProperties}>
          <caption className="sr-only">{titulo}</caption>
          <thead>
            <tr>
              <th scope="col" className={styles.esquina}>
                <span className="sr-only">Sitio</span>
              </th>
              {c.columnas.map((col) => (
                <th key={col.clave} scope="col" className={styles.horaArriba}>
                  {col.hora}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.filas.map((f) => (
              <tr key={f.nombre}>
                <th scope="row" className={styles.sitioIzquierda}>
                  <span className={styles.sitioNombre}>{f.nombre}</span>
                  <span className={styles.sitioResumen}>{f.resumen}</span>
                </th>
                {f.celdas.map((celda, i) => (
                  <Celda key={c.columnas[i].clave} celda={celda} huecos={huecos} vacia={`${f.nombre}, ${c.columnas[i].hora}:00: sin dato`} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

interface Huecos {
  pct: boolean;
  mm: boolean;
  viento: boolean;
}

function Celda({ celda, huecos, vacia }: { celda: CeldaComparada | null; huecos: Huecos; vacia: string }) {
  if (!celda) return <td className={styles.celda} aria-label={vacia} />;
  return (
    <td
      className={styles.celda}
      data-seca={celda.seca || undefined}
      data-llueve={celda.llueve || undefined}
      aria-label={celda.etiqueta}
    >
      <span className={styles.cielo} aria-hidden>
        <IconoDelTiempoColor icono={celda.icono} className={styles.icono} />
        <span className={styles.temperatura}>{celda.temperatura}</span>
      </span>
      {(huecos.pct || huecos.mm) && (
        <span className={styles.lluvia} aria-hidden>
          {huecos.pct && <span className={styles.lluviaPct}>{celda.lluviaPct}</span>}
          {huecos.mm && <span className={styles.lluviaMm}>{celda.lluviaMm}</span>}
        </span>
      )}
      {huecos.viento && (
        <span className={styles.viento} aria-hidden>
          {celda.viento && (
            <>
              <ArrowUp className={styles.flecha} style={{ transform: `rotate(${celda.viento.flechaGrados}deg)` }} />
              {Math.round(celda.viento.kmh)}
              {celda.viento.rachaKmh != null && <span className={styles.racha}>{Math.round(celda.viento.rachaKmh)}</span>}
            </>
          )}
        </span>
      )}
    </td>
  );
}
