"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { VueltaDeAjustes } from "./vuelta-de-ajustes";

function Leida() {
  const todos = useSearchParams().getAll("desde");
  // Repetido llega como lista, igual que en `searchParams` de la página: es desconocido.
  return <VueltaDeAjustes desde={todos.length > 1 ? todos : todos[0]} />;
}

/**
 * `VueltaDeAjustes` para un `loading.tsx`: lee `?desde=` de la dirección, así
 * el esqueleto dice ya «‹ Avisos» y no cambia de «‹ Ajustes» a «‹ Avisos» al
 * llegar la pantalla. El `<Suspense>` es lo que pide Next para
 * `useSearchParams` en lo que se prepara de antemano.
 */
export function VueltaDeLaDireccion() {
  return (
    <Suspense fallback={<VueltaDeAjustes desde={null} />}>
      <Leida />
    </Suspense>
  );
}
