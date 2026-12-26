"use client";

import { useState } from "react";

import s from "./ficha.module.css";

export interface FilaDeVuelta {
  n: number;
  nombre: string;
  tiempo: string;
  /** Potencia («312 W») o ritmo («4:12/km»), según la actividad. */
  /** `null`: esa vuelta no lo trae. */
  esfuerzo: string | null;
  /** El pulso («148 ppm») o, en los largos, las brazadas. */
  pulso: string | null;
}

const A_LA_VISTA = 12;

/**
 * LAS VUELTAS (o los parciales): una tabla de verdad, con cabecera. Con más
 * de doce (una sesión de 40 vueltas) salen las doce primeras y un botón que
 * enseña el resto: la ficha no se convierte en una tabla interminable.
 */
export function VueltasDeLaFicha({
  filas,
  columnaDeEsfuerzo,
  conPulso,
  columnaDePulso = "Pulso",
}: {
  filas: FilaDeVuelta[];
  /** `null`: el deporte no tiene ni ritmo ni potencia (el gimnasio), y no hay columna. */
  columnaDeEsfuerzo: string | null;
  conPulso: boolean;
  /** El nombre de la última columna: en los largos de la piscina son las brazadas. */
  columnaDePulso?: string;
}) {
  const [todas, setTodas] = useState(false);
  const visibles = todas ? filas : filas.slice(0, A_LA_VISTA);
  const ocultas = filas.length - visibles.length;
  return (
    <>
      <table className={s.vueltas}>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Tramo</span>
            </th>
            <th scope="col">Tiempo</th>
            {columnaDeEsfuerzo ? <th scope="col">{columnaDeEsfuerzo}</th> : null}
            {conPulso ? <th scope="col">{columnaDePulso}</th> : null}
          </tr>
        </thead>
        <tbody>
          {visibles.map((f) => (
            <tr key={f.n}>
              <th scope="row">{f.nombre}</th>
              <td>{f.tiempo}</td>
              {columnaDeEsfuerzo ? <td>{f.esfuerzo ?? <span className="sr-only">sin dato</span>}</td> : null}
              {conPulso ? <td>{f.pulso ?? <span className="sr-only">sin dato</span>}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {filas.length > A_LA_VISTA ? (
        <button type="button" className={s.verTodas} onClick={() => setTodas((v) => !v)} aria-expanded={todas}>
          {todas ? "Ver menos" : `Ver las ${filas.length} (${ocultas} más)`}
        </button>
      ) : null}
    </>
  );
}
