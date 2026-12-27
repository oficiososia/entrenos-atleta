"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { HuecoDeFicha } from "@/components/detalle/piezas";
import detalle from "@/components/detalle/detalle.module.css";
import { tituloRecordado } from "@/components/layout/titulo-que-viaja";
import { Compartido, nombreCompartido } from "@/components/layout/transiciones";

/**
 * El icono y el título de la ficha mientras llega. Con `?sesion=` en la
 * dirección lleva el nombre compartido de ESA sesión, así que la que se tocó
 * viaja a su sitio aunque los datos tarden; y si se tocó en la semana, con su
 * título ya escrito (`components/layout/titulo-que-viaja.tsx`).
 */
export function TitularEnEspera() {
  return (
    <Suspense fallback={<Titular texto={null} />}>
      <DeLaSesion />
    </Suspense>
  );
}

function DeLaSesion() {
  const id = useSearchParams().get("sesion");
  if (!id) return <Titular texto={null} />;
  const nombre = nombreCompartido.sesion(id);
  return (
    <Compartido nombre={nombre}>
      <Titular texto={tituloRecordado(nombre)} />
    </Compartido>
  );
}

function Titular({ texto }: { texto: string | null }) {
  return (
    <div className={detalle.titular}>
      <HuecoDeFicha style={{ width: 56, height: 56, borderRadius: "var(--radius-tarjeta)" }} />
      {texto ? (
        <h1>{texto}</h1>
      ) : (
        // El alto del título: una línea de `clamp(28px, 8.6vw, 34px)` a 1,18.
        <HuecoDeFicha style={{ width: "62%", height: "calc(clamp(28px, 8.6vw, 34px) * 1.18)" }} />
      )}
    </div>
  );
}
