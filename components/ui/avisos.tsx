"use client";

import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Toaster } from "sonner";

import styles from "./avisos.module.css";

/**
 * El sitio de los avisos de la app: el `<Toaster>` de sonner, montado una vez
 * en `app/layout.tsx`. Es el ÚNICO sistema de avisos pasajeros (éxito →
 * `toast.success`, fallo → `toast.error`, aviso → `toast.warning`, dato →
 * `toast.info` o `toast`). El título va corto y en negrita; el detalle, en
 * `description`; si el texto pide hacer algo («Deshacer», «Reintentar»), va
 * como `action`, un botón de verdad.
 *
 * ESTILO iPHONE (21-dic-2026, «profesionalizar los banners»; la app del
 * entrenador hace lo mismo para que se parezcan). Sonner va `unstyled`: se
 * queda con lo suyo —posición, apilado, gesto de deslizar, temporizador que se
 * para al pasar el ratón— y el aspecto es nuestro (`avisos.module.css`):
 *  · material translúcido con desenfoque (el aviso es fijo, así que el blur
 *    cabe según `docs/rediseno-efectos.md`), al 92 % y con respaldo opaco;
 *    sombra en capas tintada con la tinta de la marca;
 *  · icono de color dentro de un círculo de su tinte (éxito, dato, aviso,
 *    error), título en negrita y una línea de detalle;
 *  · botón de acción en píldora y ✕ para cerrar («Cerrar aviso»);
 *  · se cierra solo a los `DURACION_MS` con una barra de tiempo abajo, que se
 *    para mientras el ratón está encima (como el temporizador de sonner);
 *  · entra deslizando y fundiendo; con `prefers-reduced-motion`, solo funde y
 *    sin barra;
 *  · `expand`: los avisos se apilan uno encima de otro con `gap`, sin
 *    montarse (antes se metían en «baraja» y el de detrás quedaba tapado).
 *
 * Dónde se posan: con barra de pestañas (por debajo de 1024 px), abajo y
 * centrados, por encima de la barra y de la zona segura (`--avisos-abajo`, en
 * `app/globals.css`); en escritorio, abajo a la derecha. El corte es el de la
 * barra de pestañas (`lg:`), no el de 600 de sonner.
 */

/** Lo que dura un aviso en pantalla (lo que tarda en llenarse la barra). */
export const DURACION_MS = 5000;

const ESCRITORIO = "(min-width: 1024px)";

function suscribir(avisar: () => void): () => void {
  const m = window.matchMedia(ESCRITORIO);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
}

/** El círculo de color con su icono (trazo 2, 24 × 24, como el resto de iconos). */
function Icono({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const ICONOS = {
  success: (
    <Icono>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Icono>
  ),
  info: (
    <Icono>
      <path d="M12 11v6" />
      <path d="M12 7.2v.1" />
    </Icono>
  ),
  warning: (
    <Icono>
      <path d="M12 7v6" />
      <path d="M12 16.8v.1" />
    </Icono>
  ),
  error: (
    <Icono>
      <path d="M7.5 7.5l9 9M16.5 7.5l-9 9" />
    </Icono>
  ),
};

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
      className={styles.pila}
      style={{ "--aviso-duracion": `${DURACION_MS}ms` } as CSSProperties}
      position={escritorio ? "bottom-right" : "bottom-center"}
      offset={{ bottom: "var(--avisos-abajo)" }}
      mobileOffset={{ bottom: "var(--avisos-abajo)", left: 16, right: 16 }}
      swipeDirections={escritorio ? ["right", "bottom"] : ["bottom", "left", "right"]}
      duration={DURACION_MS}
      expand
      gap={10}
      visibleToasts={3}
      closeButton
      icons={ICONOS}
      containerAriaLabel="Avisos"
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: "Cerrar aviso",
        classNames: {
          toast: styles.aviso,
          icon: styles.icono,
          content: styles.contenido,
          title: styles.titulo,
          description: styles.detalle,
          actionButton: styles.accion,
          cancelButton: styles.cancelar,
          closeButton: styles.cerrar,
          success: styles.exito,
          info: styles.dato,
          warning: styles.advertencia,
          error: styles.error,
        },
      }}
    />
  );
}
