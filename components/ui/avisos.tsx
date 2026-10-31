"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { Toaster } from "sonner";

/**
 * El sitio de los avisos de la app: el `<Toaster>` de sonner, montado una vez
 * en `app/layout.tsx`. Es el ÚNICO sistema de avisos de la app: el aviso propio
 * del shell se retiró el 30-oct-2026 y sus usos llaman ya a `toast` de sonner
 * (éxito → `toast.success`, fallo → `toast.error`, lo demás → `toast`).
 *
 * Dónde se posan:
 *  · Con barra de pestañas (por debajo de 1024px): abajo y centrados, por
 *    encima de la barra y de la zona segura (`--avisos-abajo`, en
 *    `app/globals.css`). Por debajo de 600px sonner los pone a todo el ancho
 *    con `mobileOffset` de margen.
 *  · En escritorio: abajo a la derecha, como antes.
 * El corte es el de la barra de pestañas (`lg:`), no el de 600 de sonner: entre
 * 600 y 1024 sigue habiendo barra, y el aviso de esquina la pisaba.
 *
 * Entran desde abajo (es su posición: sonner los desliza desde el borde en el
 * que se posan) y se cierran deslizando —hacia abajo o a los lados en móvil;
 * hacia la derecha o abajo en escritorio (`swipeDirections`)— y con la ✕
 * (`closeButton`).
 *
 * Aspecto de Nexo (`docs/marca/HANDOFF.md`) y no el de sonner: la fuente de la
 * app (sonner trae su propia pila de sistema), superficie con borde de 1 px,
 * radio de tarjeta (`--radius-xl`, 10) y la sombra de «capa» del handoff, la
 * misma de las hojas. Sin `richColors`: rellenaba de verde o rojo la tarjeta
 * entera, y el handoff no pinta superficies de estado; el estado lo dice el
 * icono, en el color de texto de éxito, aviso o peligro. Los colores van por las
 * variables de sonner (`--normal-*`) en el `style` del contenedor, que ganan
 * a las suyas sin `!important`.
 */

const MARCA = {
  "--normal-bg": "var(--color-surface)",
  "--normal-border": "var(--color-border)",
  "--normal-text": "var(--color-fg)",
  "--border-radius": "var(--radius-xl)",
  fontFamily: "inherit",
} as CSSProperties;

const ESCRITORIO = "(min-width: 1024px)";

function suscribir(avisar: () => void): () => void {
  const m = window.matchMedia(ESCRITORIO);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
}

export function Avisos() {
  // En el servidor no hay ancho: se pinta como móvil y se corrige al hidratar
  // (para entonces todavía no hay ningún aviso en pantalla).
  const escritorio = useSyncExternalStore(
    suscribir,
    () => window.matchMedia(ESCRITORIO).matches,
    () => false,
  );

  return (
    <Toaster
      closeButton
      style={MARCA}
      position={escritorio ? "bottom-right" : "bottom-center"}
      offset={{ bottom: "var(--avisos-abajo)" }}
      mobileOffset={{ bottom: "var(--avisos-abajo)", left: 16, right: 16 }}
      swipeDirections={escritorio ? ["right", "bottom"] : ["bottom", "left", "right"]}
      toastOptions={{
        classNames: {
          // `!` porque el CSS de sonner va sin capa y gana a cualquier utilidad.
          toast: "!shadow-[0_8px_24px_rgb(18_26_38/0.12)]",
          success: "[&_[data-icon]]:text-[color:var(--color-success-text)]",
          error: "[&_[data-icon]]:text-[color:var(--color-danger-text)]",
          warning: "[&_[data-icon]]:text-[color:var(--color-warning-text)]",
        },
      }}
    />
  );
}
