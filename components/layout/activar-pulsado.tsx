"use client";

import { useEffect } from "react";

/**
 * Hace que `:active` se pinte en iOS Safari. Lo monta `app/layout.tsx`, en la
 * RAÍZ, para que lo tengan también el acceso, el alta y las pantallas de error.
 *
 * Safari en iOS solo aplica `:active` (y con él el pulsado de `.pulsable`, en
 * `app/globals.css`) si el documento tiene algún listener de `touchstart`; sin
 * ninguno, el botón cambia al soltar y no al apretar. Un listener pasivo y
 * vacío en `document` basta y no cuesta nada: pasivo no bloquea el scroll.
 * Se registra una vez y no pinta nada.
 */
export function ActivarPulsado() {
  useEffect(() => {
    const vacio = () => {};
    document.addEventListener("touchstart", vacio, { passive: true });
    return () => document.removeEventListener("touchstart", vacio);
  }, []);
  return null;
}
