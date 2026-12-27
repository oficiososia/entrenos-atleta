"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";

import { TituloEnEspera } from "@/components/layout/titulo-que-viaja";
import { nombreCompartido } from "@/components/layout/transiciones";
import { Skeleton } from "@/components/ui/skeleton";

import s from "./ajustes.module.css";

/**
 * El título de una subpantalla de Ajustes que llega con sus datos (una ruta, un
 * segmento): la caja de 41 del `<h1>`, con el nombre que se tocó en la lista o
 * en hueso. El id sale de la dirección (un `loading.tsx` no recibe `params`); va
 * en su `<Suspense>`, como en `actividades/[id]/loading.tsx`.
 */
export function TituloDeAjustesEnEspera({ de }: { de: "ruta" | "segmento" }) {
  return (
    <Suspense fallback={HUECO}>
      <ConSuNombre de={de} />
    </Suspense>
  );
}

const HUECO = (
  <div className={`${s.titulo} flex h-[41px] items-center`}>
    <Skeleton className="h-6 w-3/5" />
  </div>
);

function ConSuNombre({ de }: { de: "ruta" | "segmento" }) {
  const { id } = useParams<{ id: string }>();
  return (
    <TituloEnEspera nombre={nombreCompartido[de](id)} hueco={HUECO}>
      {(texto) => (
        <div className={s.titulo} data-largo={texto.length > 20 ? "" : undefined} data-viaja="">
          {texto}
        </div>
      )}
    </TituloEnEspera>
  );
}
