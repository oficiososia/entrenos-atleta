import { ArrowUp } from "lucide-react";

import type { Comparativa } from "@/lib/meteo/comparativa";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./comparativa.module.css";

/**
 * LA TABLA COMPARATIVA de una ruta (`/tiempo/comparar/[fecha]`): una fila por
 * sitio y una columna por hora útil. Cada celda, como la tira por horas: la
 * raya fina arriba si es seca, el icono, el % SOLO si llueve y el viento (flecha
 * hacia donde va y racha) SOLO si es relevante. Todo llega hecho de
 * `comparativa()` (`lib/meteo/comparativa.ts`); aquí solo se pinta.
 *
 * Tabla de verdad (`<table>` con cabeceras de fila y de columna) para el
 * lector de pantalla, y cada celda con su `aria-label` completo. A 390 px se
 * desplaza en horizontal DENTRO de su caja con la columna de los nombres fija;
 * en el iPad y el escritorio cabe entera. Sin hooks.
 */
export function TablaComparativa({ c, titulo }: { c: Comparativa; titulo: string }) {
  return (
    <div className={styles.marco}>
      <table className={styles.tabla} style={{ "--columnas": c.columnas.length } as React.CSSProperties}>
        <caption className="sr-only">{titulo}</caption>
        <thead>
          <tr>
            <th scope="col" className={styles.esquina}>
              <span className="sr-only">Sitio</span>
            </th>
            {c.columnas.map((col) => (
              <th key={col.clave} scope="col" className={styles.hora}>
                {col.hora}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {c.filas.map((f) => (
            <tr key={f.nombre}>
              <th scope="row" className={styles.sitio}>
                <span className={styles.sitioNombre}>{f.nombre}</span>
                <span className={styles.sitioResumen}>{f.resumen}</span>
              </th>
              {f.celdas.map((celda, i) =>
                celda ? (
                  <td
                    key={c.columnas[i].clave}
                    className={styles.celda}
                    data-seca={celda.seca || undefined}
                    data-llueve={celda.llueve || undefined}
                    aria-label={celda.etiqueta}
                  >
                    <IconoDelTiempoVista icono={celda.icono} className={styles.icono} />
                    <span className={styles.lluvia} aria-hidden>
                      {celda.lluvia ?? " "}
                    </span>
                    {celda.viento ? (
                      <span className={styles.viento} aria-hidden>
                        <ArrowUp className={styles.flecha} style={{ transform: `rotate(${celda.viento.flechaGrados}deg)` }} />
                        {Math.round(celda.viento.rachaKmh ?? celda.viento.kmh)}
                      </span>
                    ) : (
                      <span className={styles.viento} aria-hidden>
                        {" "}
                      </span>
                    )}
                  </td>
                ) : (
                  <td key={c.columnas[i].clave} className={styles.celda} aria-label={`${f.nombre}, ${c.columnas[i].hora}:00: sin dato`} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
