"use client";

import { useEffect } from "react";

/** Lo que responde al dedo: todo `.pulsable` y las pestañas de la barra de abajo. */
const PULSABLES = '.pulsable, nav[aria-label="Navegación principal"] a';

/**
 * Hace que `:active` se pinte en iOS Safari, y da un toque háptico ligero al
 * pulsar. Lo monta `app/layout.tsx`, en la RAÍZ, para que lo tengan también el
 * acceso, el alta y las pantallas de error. Se registra una vez y no pinta nada.
 *
 * · `:active` en iOS: Safari solo aplica `:active` (y con él el pulsado de
 *   `.pulsable`, en `app/globals.css`) si el documento tiene algún listener de
 *   `touchstart`; sin ninguno, el botón cambia al soltar y no al apretar. Uno
 *   pasivo y vacío en `document` basta: pasivo no bloquea el scroll.
 * · TOQUE HÁPTICO (transiciones, 23-dic-2026): un pulso de 8 ms al tocar algo
 *   que responde al dedo —el «tic» de las pestañas de iOS—, donde el navegador
 *   lo permite (`navigator.vibrate`: Chrome de Android; Safari en iOS no lo
 *   tiene y ahí no pasa nada). UN listener delegado en `document`, no uno por
 *   botón. Solo con el dedo (`pointerType` táctil del último `pointerdown`), en
 *   `click` (un toque de verdad, no el inicio de un desplazamiento), nunca en
 *   lo desactivado, y nada con `prefers-reduced-motion`.
 */
export function ActivarPulsado() {
  useEffect(() => {
    const vacio = () => {};
    let conElDedo = false;
    const alApretar = (e: PointerEvent) => {
      conElDedo = e.pointerType === "touch";
    };
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    const alTocar = (e: MouseEvent) => {
      if (!conElDedo || quieto.matches || typeof navigator.vibrate !== "function") return;
      const el = (e.target as Element | null)?.closest?.(PULSABLES);
      if (!el || el.matches(':disabled, [aria-disabled="true"]')) return;
      try {
        navigator.vibrate(8);
      } catch {
        // Algún navegador lanza si no hay activación del usuario: sin toque.
      }
    };
    document.addEventListener("touchstart", vacio, { passive: true });
    document.addEventListener("pointerdown", alApretar, { passive: true, capture: true });
    document.addEventListener("click", alTocar, { passive: true, capture: true });
    return () => {
      document.removeEventListener("touchstart", vacio);
      document.removeEventListener("pointerdown", alApretar, { capture: true });
      document.removeEventListener("click", alTocar, { capture: true });
    };
  }, []);
  return null;
}
