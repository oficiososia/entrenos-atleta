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
  pulso: string | null;
}

const A_LA_VISTA = 12;

/**
 * LAS VUELTAS (o los parciales): una tabla de verdad, con cabecera. Con más
 * de doce (una sesión de 40 vueltas) salen las doce primeras y un botón que
 * enseña el resto: la ficha no se convierte en una tabla interminable.
 */
export function VueltasDeLaFicha({ filas, columnaDeEsfuerzo, conPulso }: { filas: FilaDeVuelta[]; columnaDeEsfuerzo: string; conPulso: boolean }) {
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
            <th scope="col">{columnaDeEsfuerzo}</th>
            {conPulso ? <th scope="col">Pulso</th> : null}
          </tr>
        </thead>
        <tbody>
          {visibles.map((f) => (
            <tr key={f.n}>
              <th scope="row">{f.nombre}</th>
              <td>{f.tiempo}</td>
              <td>{f.esfuerzo ?? <span className="sr-only">sin dato</span>}</td>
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
