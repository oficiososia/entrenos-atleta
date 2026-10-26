"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import styles from "./sheet.module.css";

/**
 * Sheet — hoja inferior modal, anclada al shell (no al viewport).
 *
 * El prototipo la resuelve con un `<button>` a pantalla completa de fondo y
 * nada más. Aquí, además:
 *  · `role="dialog" aria-modal` y `aria-label`, para que el lector de pantalla
 *    anuncie que se ha abierto algo modal.
 *  · Escape cierra.
 *  · El foco entra en la hoja al abrir y vuelve al disparador al cerrar. Sin
 *    esto, quien navega con teclado sigue en la lista de detrás mientras la
 *    hoja tapa la pantalla. Si no hubo disparador (la hoja se abrió sola, como
 *    los avisos de «Hoy»), vuelve a `devolverFoco`; sin él, caía al principio
 *    de la página (26-oct-2026).
 *  · Y no se escapa: Tab y Mayús+Tab dan la vuelta dentro de la hoja
 *    (`atraparFoco`). Antes, tres Tab después de abrirla el foco ya estaba en
 *    la pantalla de detrás, que la hoja tapa.
 */
export function Sheet({
  open,
  onClose,
  label,
  children,
  className,
  devolverFoco,
}: {
  open: boolean;
  onClose: () => void;
  /** Adónde va el foco al cerrar si la hoja se abrió sola, sin un botón que la abriera. */
  devolverFoco?: () => HTMLElement | null;
  /** Nombre accesible de la hoja (lo que hay dentro, en una línea). */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  // Por referencia: quien la usa suele pasar funciones nuevas en cada render, y
  // si fueran dependencias del efecto, el disparador se volvería a apuntar en
  // cada repintado (y acababa siendo la propia hoja, que desaparece al cerrar).
  const alCerrar = useRef(onClose);
  const destinoSinDisparador = useRef(devolverFoco);
  useEffect(() => {
    alCerrar.current = onClose;
    destinoSinDisparador.current = devolverFoco;
  });

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    panel.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") alCerrar.current();
      if (e.key === "Tab") atraparFoco(e, panel.current);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const o = opener.current;
      const hubo = o instanceof HTMLElement && o !== document.body && o.isConnected;
      (hubo ? o : destinoSinDisparador.current?.())?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className={styles.sheetLayer}>
      <button
        type="button"
        className={styles.scrim}
        onClick={onClose}
        aria-label="Cerrar"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cn(styles.sheet, className)}
      >
        <span className={styles.grabber} aria-hidden />
        {children}
      </div>
    </div>
  );
}

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Tab en el último enfocable vuelve al primero, y Mayús+Tab en el primero, al último. */
function atraparFoco(e: KeyboardEvent, panel: HTMLElement | null) {
  if (!panel) return;
  const todos = Array.from(panel.querySelectorAll<HTMLElement>(ENFOCABLES));
  if (todos.length === 0) {
    e.preventDefault();
    return;
  }
  const primero = todos[0];
  const ultimo = todos[todos.length - 1];
  const activo = document.activeElement;
  const fuera = !panel.contains(activo);
  if (e.shiftKey && (activo === primero || activo === panel || fuera)) {
    e.preventDefault();
    ultimo.focus();
  } else if (!e.shiftKey && (activo === ultimo || fuera)) {
    e.preventDefault();
    primero.focus();
  }
}
