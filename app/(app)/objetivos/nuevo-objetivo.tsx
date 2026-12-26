"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

import { useAnunciar } from "./aviso-de-objetivos";
import { EventForm } from "./event-form";
import o from "./objetivos.module.css";

const sinCambios = () => () => {};

/**
 * «Añadir objetivo»: el botón principal de la pantalla y la hoja del alta que
 * abre (base de iPhone, 23-dic-2026; antes el formulario se abría en una
 * tarjeta, en el sitio). La hoja se cierra al guardar o al cancelar. Lo monta
 * `page.tsx`: al pie de las listas o, sin carreras, dentro de la tarjeta que
 * explica para qué sirven.
 */
export function NuevoObjetivo({
  abiertoAlEntrar = false,
}: {
  /** Llega abierto (`/objetivos?nuevo=1`): desde Hoy o Ajustes sin carrera. */
  abiertoAlEntrar?: boolean;
}) {
  // La hoja se cuelga del shell, que no existe en el HTML del servidor: la que
  // llega abierta sube en cuanto la pantalla está montada, no antes.
  const montado = useSyncExternalStore(
    sinCambios,
    () => true,
    () => false,
  );
  // Lo que el atleta ha hecho (abrir o cerrar) manda sobre cómo llegó.
  const [elegido, setElegido] = useState<boolean | null>(null);
  const abierto = elegido ?? (abiertoAlEntrar && montado);
  const boton = useRef<HTMLButtonElement>(null);
  const anunciar = useAnunciar();
  const cerrar = useCallback(() => setElegido(false), []);

  return (
    <>
      {/* El gesto principal de la pantalla. */}
      <Button ref={boton} variant="oro" size="lg" aria-haspopup="dialog" onClick={() => setElegido(true)}>
        Añadir objetivo
      </Button>
      <Sheet
        open={abierto}
        onClose={cerrar}
        label="Nuevo objetivo"
        className={o.hoja}
        // La que llegó abierta no tuvo botón que la abriera: el foco vuelve a este.
        devolverFoco={() => boton.current}
      >
        <EventForm initial={null} onDone={cerrar} onSaved={() => anunciar("Objetivo guardado.")} />
      </Sheet>
    </>
  );
}
