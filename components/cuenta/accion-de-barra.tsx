"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import s from "./ajustes.module.css";

/** El hueco de la derecha de la barra de `<CabeceraDeAjustes>`. */
export const HUECO_DE_LA_BARRA = "data-accion-de-barra";

const sinCambios = () => () => {};

/**
 * Pone algo a la derecha de la barra de arriba de la pantalla, desde dentro de
 * ella (un formulario cliente que sabe si está guardando). Sirve para el
 * «Guardar» de los formularios: en un iPhone, con el teclado abierto, el botón
 * del pie queda debajo del teclado; la barra de arriba no se tapa nunca.
 *
 * En ordenador la barra no existe y esto no pinta nada: queda el botón del pie.
 */
export function AccionDeBarra({ children }: { children: ReactNode }) {
  const hueco = useSyncExternalStore(
    sinCambios,
    () => document.querySelector(`[${HUECO_DE_LA_BARRA}]`),
    () => null,
  );
  return hueco ? createPortal(children, hueco) : null;
}

/**
 * «Guardar» en la barra: el botón de enviar de un formulario que vive más
 * abajo (`form`, el `id` del `<form>`). Mientras guarda, apagado y «Guardando…».
 */
export function GuardarEnLaBarra({
  form,
  guardando = false,
  desactivado = false,
  children = "Guardar",
  ocupado = "Guardando…",
  peligro = false,
  className,
}: {
  form: string;
  guardando?: boolean;
  desactivado?: boolean;
  children?: string;
  /** Lo que dice mientras `guardando` («Enviando…», «Borrando…»). */
  ocupado?: string;
  /** Una acción que destruye («Borrar»): en rojo cuando está lista. */
  peligro?: boolean;
  className?: string;
}) {
  return (
    <AccionDeBarra>
      <button
        type="submit"
        form={form}
        disabled={guardando || desactivado}
        aria-busy={guardando || undefined}
        data-peligro={peligro || undefined}
        className={cn(s.accionDeBarra, "pulsable", className)}
      >
        {guardando ? ocupado : children}
      </button>
    </AccionDeBarra>
  );
}
