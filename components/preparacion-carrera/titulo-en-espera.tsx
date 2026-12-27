"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { TituloEnEspera } from "@/components/layout/titulo-que-viaja";
import { nombreCompartido } from "@/components/layout/transiciones";
import { Skeleton } from "@/components/ui/skeleton";

import s from "./preparar-carrera.module.css";

/** El nombre de la carrera en el esqueleto del formulario (`/preparar-carrera/nuevo?catalogo=…&carrera=…`). */
export function NombreDeLaCarreraEnEspera() {
  return (
    <Suspense fallback={HUECO}>
      <DeLaDireccion />
    </Suspense>
  );
}

const HUECO = (
  <div className={`${s.carreraNombre} flex h-[1.05em] items-center`}>
    <Skeleton className="h-[0.7em] w-4/5" />
  </div>
);

function DeLaDireccion() {
  const q = useSearchParams();
  const id = q.get("carrera") ?? q.get("catalogo");
  if (!id) return HUECO;
  return (
    <TituloEnEspera nombre={nombreCompartido.carrera(id)} hueco={HUECO}>
      {(texto) => <div className={s.carreraNombre}>{texto}</div>}
    </TituloEnEspera>
  );
}
