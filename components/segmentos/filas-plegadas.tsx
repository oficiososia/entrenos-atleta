"use client";

import { Fragment, useState, type ReactNode } from "react";

import styles from "./segmentos.module.css";

/** Una fila ya pintada (su `<tr>`) y si se ve de entrada. */
export interface FilaPlegable {
  clave: string | number;
  aLaVista: boolean;
  fila: ReactNode;
}

/**
 * EL CUERPO DE UNA TABLA CON UNAS FILAS A LA VISTA y las demás plegadas tras
 * UN control: «Ver las N» (N = todas) y, abierta, «Ver menos». Sin plegadas no
 * hay control. Las filas llegan pintadas y en su orden; qué filas se ven lo
 * decide quien la usa (en «Subidas», las que más suben: `subidasALaVista` de
 * `lib/segmentos/en-la-actividad.ts`).
 *
 * `columnas` es cuántas tiene la tabla (el control ocupa la fila entera).
 *
 * La usa `segmentos-de-la-actividad.tsx`. Su gemela en la app del entrenador
 * es `entrenos-online/components/segmentos/filas-plegadas.tsx` (la misma
 * conducta, con sus estilos).
 */
export function FilasPlegadas({ filas, columnas }: { filas: readonly FilaPlegable[]; columnas: number }) {
  const [todas, setTodas] = useState(false);
  const hayPlegadas = filas.some((f) => !f.aLaVista);
  return (
    <tbody>
      {filas.map((f) => (todas || f.aLaVista ? <Fragment key={f.clave}>{f.fila}</Fragment> : null))}
      {hayPlegadas && (
        <tr>
          <td colSpan={columnas} className={styles.celdaVerTodas}>
            <button type="button" className={styles.verTodas} aria-expanded={todas} onClick={() => setTodas(!todas)}>
              {todas ? "Ver menos" : `Ver las ${filas.length}`}
            </button>
          </td>
        </tr>
      )}
    </tbody>
  );
}
