"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";

import { TituloEnEspera } from "@/components/layout/titulo-que-viaja";
import { nombreCompartido } from "@/components/layout/transiciones";

import s from "./informe-en-espera.module.css";

/**
 * EL INFORME MIENTRAS LLEGA: su papel, la portada en tinta y, a la altura de su
 * título, el nombre de la carrera que se tocó en la lista, que viaja hasta
 * aquí. La otra punta está en este esqueleto y no en el `<h1>` del informe:
 * `piezas-del-informe.tsx` es espejo del repositorio del entrenador.
 */
export function InformeEnEspera() {
  return (
    <div className={s.papel} aria-busy="true">
      <span className="sr-only" role="status">
        Cargando tu informe…
      </span>
      <div className={s.portada}>
        <Suspense fallback={null}>
          <Nombre />
        </Suspense>
      </div>
    </div>
  );
}

function Nombre() {
  const { id } = useParams<{ id: string }>();
  return (
    <TituloEnEspera nombre={nombreCompartido.informe(id)} hueco={<div className={s.nombre} />}>
      {(texto) => <div className={s.nombre}>{texto}</div>}
    </TituloEnEspera>
  );
}
