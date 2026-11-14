"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { EventForm } from "./event-form";
import s from "./objetivos.module.css";

/**
 * «Añadir objetivo»: un botón que abre el formulario de alta en una tarjeta de
 * vidrio, y que vuelve a ser botón al guardar o al cancelar. La pantalla dice
 * primero qué tienes apuntado; el alta va debajo y cerrada. Lo monta `page.tsx`.
 * Es el gesto principal de la pantalla: en oro (Amanecer), a todo el ancho en
 * el móvil y a su medida desde 640.
 */
export function NuevoObjetivo({
  dentroDelVacio = false,
  abiertoAlEntrar = false,
}: {
  dentroDelVacio?: boolean;
  /** Llega abierto (`/objetivos?nuevo=1`): desde Hoy o Ajustes sin carrera. */
  abiertoAlEntrar?: boolean;
}) {
  const [abierto, setAbierto] = useState(abiertoAlEntrar);

  if (!abierto) {
    return (
      <Button variant="oro" size="lg" onClick={() => setAbierto(true)} className="sm:w-auto sm:justify-self-start">
        Añadir objetivo
      </Button>
    );
  }

  // Dentro del estado vacío (pulido 9-nov, C-15) el alta se abre EN esa
  // tarjeta: otra tarjeta de vidrio dentro sería vidrio sobre vidrio.
  return (
    <section aria-labelledby="nuevo-objetivo" className={dentroDelVacio ? s.altaEnVacio : cn("vidrio", s.alta)}>
      <h2 id="nuevo-objetivo" className="mb-4 text-[length:var(--fs-6)] font-extrabold text-[color:var(--color-fg)]">
        Nuevo objetivo
      </h2>
      <EventForm initial={null} onDone={() => setAbierto(false)} />
    </section>
  );
}
