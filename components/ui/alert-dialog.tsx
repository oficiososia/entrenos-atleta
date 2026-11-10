"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { useBloquearScroll } from "@/components/ui/use-bloquear-scroll";
import { cn } from "@/lib/utils";

interface AlertDialogProps {
  /** Componente 100% controlado: el padre decide cuándo se abre/cierra. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Se ejecuta al confirmar. El diálogo se cierra justo después. */
  onConfirm: () => void;
  /** "danger" (por defecto) para acciones destructivas; "brand" para el resto. */
  confirmTone?: "danger" | "brand";
  confirmDisabled?: boolean;
  confirmLoading?: boolean;
}

/**
 * Diálogo de confirmación modal (reemplazo de `window.confirm`), construido
 * sobre `<dialog>` nativo en vez de un `<div role="dialog">` a mano (como
 * `components/actividades/pair-modal.tsx`).
 *
 * Por qué `<dialog>`: `showModal()` da GRATIS, sin JS propio ni librería, las
 * tres cosas que hacen que un diálogo sea usable y no un adorno:
 *
 * 1. El resto de la página queda `inert` automáticamente mientras está
 *    abierto — no navegable con Tab, oculto para lectores de pantalla. Es
 *    justo lo que le falta a `pair-modal.tsx` hoy.
 * 2. El foco queda ATRAPADO dentro: Tab/Shift+Tab ciclan solo entre sus
 *    elementos, sin que el navegador necesite ayuda de un "focus trap" en JS.
 * 3. `Escape` cierra el `<dialog>` nativo solo (evento `cancel` → `close`)
 *    sin JS propio — el cierre nativo exige un evento de teclado *trusted*
 *    completo (con `code`/`keyCode`), por eso el simulador de teclado de
 *    algunas herramientas de automatización, que solo rellena `key`, no
 *    logra dispararlo; con un teclado real (o Playwright) sí cierra.
 *
 * Lo que SÍ hace falta a mano (el resto de este fichero):
 * - Foco inicial en el botón MENOS destructivo (Cancelar) y no en el que
 *   `showModal()` elegiría por defecto — un Intro reflejo no debe borrar
 *   nada.
 * - Enterarse de que se cerró y devolver el foco a quien lo abrió: React
 *   19.2 tipa `onClose`/`onCancel` en `<dialog>`, pero en la práctica (React
 *   19.2.4) esos props NO se disparan — 'close'/'cancel' no burbujean y no
 *   están en la lista de eventos delegados. Verificado con un
 *   `addEventListener('close', …)` de control: con `onClose` como único
 *   listener, cerrar con el botón Cancelar dejaba el `<dialog>` nativo
 *   cerrado pero el estado de React (`open`) congelado en `true` —el
 *   diálogo no volvía a abrirse nunca más. Por eso el efecto de abajo
 *   engancha el evento a pelo en vez de vía prop.
 * - Que la página de detrás no se desplace: `showModal()` la hace `inert`,
 *   pero la rueda y el dedo sobre el fondo seguían moviéndola (y en iOS,
 *   rebotando). Lo para `useBloquearScroll`, el mismo de las hojas.
 * - Cerrar al pulsar fuera del contenido: no viene incluido; se compara el
 *   `target` del clic con el propio `<dialog>` (el patrón que documenta
 *   MDN para "click outside to close"), ya que el `::backdrop` no es un
 *   elemento hijo — es la única forma fiable de detectarlo.
 */
export function AlertDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  onConfirm,
  confirmTone = "danger",
  confirmDisabled = false,
  confirmLoading = false,
}: AlertDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Qué tenía el foco antes de abrir, para devolvérselo al cerrar. Es un
  // `Element` normal (no `HTMLButtonElement`): puede ser cualquier control.
  const triggerRef = useRef<Element | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  useBloquearScroll(open);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      // Guarda contra el doble-invoke de efectos en desarrollo (Strict
      // Mode): sin este `if`, la segunda pasada pisaría `triggerRef` con el
      // botón Cancelar (que la primera pasada ya enfocó) en vez de con el
      // control que de verdad abrió el diálogo.
      if (!dialog.open) {
        triggerRef.current = document.activeElement;
        dialog.showModal();
        cancelRef.current?.focus();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Único punto de salida: Escape (cancel → close nativo), clic fuera y el
  // botón Cancelar cierran el `<dialog>` (nativo o vía `.close()`) y todos
  // acaban disparando este handler — un solo sitio que avisa a React y
  // devuelve el foco, en vez de triplicar la lógica.
  const handleClose = useCallback(() => {
    onOpenChange(false);
    if (triggerRef.current instanceof HTMLElement) {
      triggerRef.current.focus();
    }
  }, [onOpenChange]);

  // `addEventListener` a pelo, NO el prop `onClose` de React (ver el porqué
  // en el comentario de cabecera): es la única forma con la que se ha visto
  // disparar de verdad este evento en pruebas.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [handleClose]);

  const handleBackdropClick = useCallback(
    (e: ReactMouseEvent<HTMLDialogElement>) => {
      // El wrapper interior detiene la propagación de sus propios clics, así
      // que si el evento llega aquí es porque cayó en el `::backdrop`
      // (target === el propio <dialog>, nunca uno de sus hijos).
      if (e.target === dialogRef.current) {
        dialogRef.current?.close();
      }
    },
    [],
  );

  const handleConfirm = useCallback(() => {
    onConfirm();
    dialogRef.current?.close();
  }, [onConfirm]);

  return (
    <dialog
      ref={dialogRef}
      onClick={handleBackdropClick}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-sm rounded-[var(--radio-hoja)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-0 text-[color:var(--color-fg)] shadow-xl",
        "backdrop:bg-black/50",
      )}
    >
      {/* Detiene la propagación: un clic dentro del contenido nunca debe
          leerse como "fuera" por `handleBackdropClick`. */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col gap-4 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1.5">
          <h2
            id={titleId}
            className="text-base font-semibold text-[color:var(--color-fg)]"
          >
            {title}
          </h2>
          {description && (
            <p
              id={descriptionId}
              className="text-sm text-[color:var(--color-fg-muted)]"
            >
              {description}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            ref={cancelRef}
            type="button"
            variant="outline"
            size="md"
            onClick={() => dialogRef.current?.close()}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmTone === "danger" ? "danger" : "brand"}
            size="md"
            // Desde Nexo (28-oct) el `danger` de <Button> es el DESTRUCTIVO del
            // handoff —secundario con texto rojo—, así que ya no hace falta
            // sobreescribir la tinta como cuando era un relleno rojo.
            onClick={handleConfirm}
            disabled={confirmDisabled}
            loading={confirmLoading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
