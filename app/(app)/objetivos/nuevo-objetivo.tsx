"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import { EventForm } from "./event-form";

/**
 * «Añadir objetivo»: un botón que abre el formulario de alta debajo de la
 * lista, y que vuelve a ser botón al guardar o al cancelar. Antes el
 * formulario estaba abierto de entrada, encima de la lista, y la pantalla de
 * Objetivos se leía como un formulario aunque ya tuvieras tus carreras
 * apuntadas. Lo monta `page.tsx`.
 */
export function NuevoObjetivo() {
  const [abierto, setAbierto] = useState(false);

  if (!abierto) {
    return (
      <Button variant="brand" onClick={() => setAbierto(true)} className="self-start">
        Añadir objetivo
      </Button>
    );
  }

  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <h2 className="mb-4 text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]">
          Nuevo objetivo
        </h2>
        <EventForm initial={null} onDone={() => setAbierto(false)} />
      </CardContent>
    </Card>
  );
}
