"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";

import { EsqueletoDeLaFicha } from "@/components/actividades/ficha/esqueleto";
import { Pantalla } from "@/components/layout/transiciones";

/**
 * Esqueleto de la ficha de una actividad: la misma forma que la página
 * (`components/actividades/ficha/esqueleto.tsx`), para que al llegar los
 * datos solo haya un fundido.
 *
 * El nombre del elemento compartido (`actividad-<id>`) sale de la URL: así la
 * tarjeta tocada viaja a la cabeza de la ficha aunque los datos tarden. Con
 * `cacheComponents`, `useParams` de una ruta dinámica se resuelve al pedirla,
 * así que va dentro de su propio `<Suspense>`: lo que se puede servir al
 * instante es el mismo esqueleto, sin nombre.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Suspense fallback={<EsqueletoDeLaFicha />}>
        <ConSuNombre />
      </Suspense>
    </Pantalla>
  );
}

function ConSuNombre() {
  const { id } = useParams<{ id: string }>();
  return <EsqueletoDeLaFicha id={id} />;
}
