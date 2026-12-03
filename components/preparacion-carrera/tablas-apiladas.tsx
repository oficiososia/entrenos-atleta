"use client";

import { useEffect } from "react";

import { esVacia, repartoDeLaTabla } from "@/lib/preparacion-carrera/tablas-apiladas";

/**
 * LAS TABLAS DEL PAPEL, APILADAS EN EL MÓVIL (vista web del informe,
 * `informe-web.tsx`). Lee las tablas ya pintadas del papel, decide cuáles se
 * apilan (`repartoDeLaTabla`) y las marca: `data-apilada` en la tabla y, en cada
 * celda, su etiqueta (`data-etiqueta`, la de su columna), si es larga
 * (`data-larga`) o la principal (`data-principal`), si va sin etiqueta
 * (`data-sin-etiqueta`), si va vacía (`data-vacia`) o lleva prefijo (`data-prefijo`).
 * La forma la pone `informe-impreso.module.css`, solo en pantalla y por debajo
 * de 640 px: en la tableta, el escritorio y el A4, siguen siendo tablas.
 *
 * Como el bloque deja de pintarse como tabla, le pone los papeles ARIA de tabla
 * (`table`, `row`, `columnheader`, `rowheader`, `cell`): el lector de pantalla la
 * sigue leyendo como tabla. La de la gráfica del ritmo (dentro de su `figure`)
 * no se toca. Sin JS no se marca nada y se leen como tablas.
 */
export function TablasApiladas({ papel }: { papel: string }) {
  useEffect(() => {
    const raiz = document.getElementById(papel);
    if (!raiz) return;
    const marcadas: HTMLTableElement[] = [];
    for (const tabla of raiz.querySelectorAll<HTMLTableElement>("table")) {
      if (tabla.closest("figure") || !tabla.tHead || tabla.tBodies.length !== 1) continue;
      const cabecera = tabla.tHead.rows[tabla.tHead.rows.length - 1];
      if (!cabecera) continue;
      const filas = [...tabla.tBodies[0]!.rows];
      const reparto = repartoDeLaTabla(
        [...cabecera.cells].map((c) => c.textContent ?? ""),
        filas.map((f) => [...f.cells].map((c) => c.textContent ?? "")),
      );
      if (!reparto) continue;
      tabla.dataset.apilada = "";
      tabla.setAttribute("role", "table");
      tabla.tHead.setAttribute("role", "rowgroup");
      tabla.tBodies[0]!.setAttribute("role", "rowgroup");
      cabecera.setAttribute("role", "row");
      for (const th of cabecera.cells) th.setAttribute("role", "columnheader");
      for (const fila of filas) {
        fila.setAttribute("role", "row");
        [...fila.cells].forEach((celda, i) => {
          const col = reparto.columnas[i]!;
          celda.setAttribute("role", celda.tagName === "TH" ? "rowheader" : "cell");
          celda.dataset.etiqueta = col.etiqueta;
          if (col.larga) celda.dataset.larga = "";
          if (col.principal) celda.dataset.principal = "";
          if (col.sinEtiqueta) celda.dataset.sinEtiqueta = "";
          if (col.prefijo) celda.dataset.prefijo = col.prefijo;
          if (esVacia(celda.textContent ?? "")) celda.dataset.vacia = "";
        });
      }
      marcadas.push(tabla);
    }
    return () => {
      for (const t of marcadas) delete t.dataset.apilada;
    };
  }, [papel]);
  return null;
}
