"use client";

/**
 * composer.tsx — campo de escritura + botón enviar del canal coach↔atleta.
 *
 * Reglas de accesibilidad y tamaño táctil:
 *   - Input a 16px mínimo (evita zoom automático en iOS con viewport <320px).
 *   - Botón submit a 44px × 44px mínimo (--touch del design system).
 *   - `<form>` nativo con `action`: el botón hace submit semántico, funciona
 *     con teclado (Enter) y sin JS.
 *   - El error de envío se pinta DENTRO del formulario y no se traga en silencio.
 *
 * Manejo de estados:
 *   1. Enviando: `isPending` bloquea el botón y deshabilita el input.
 *   2. Error: se muestra bajo el input con `role="alert"` (lector de pantalla
 *      lo anuncia al cambiar).
 *   3. Éxito: se limpia el campo. El mensaje aparece por Realtime, no por
 *      optimismo — evita duplicados si Realtime llega rápido.
 *
 * Los estilos viven en `coach-chat.module.css`. Los ternarios `isPending ?` de
 * opacidad, fondo y cursor son ahora `:disabled` en CSS: el `disabled` de los
 * dos controles sale del MISMO `isPending`, así que el resultado es idéntico
 * sin pasar por JS.
 */

import * as React from "react";
import { Icon } from "@/components/ui/icon";

import { sendMessage, type CoachMessageActionResult } from "@/app/(app)/coach/actions";

import styles from "./coach-chat.module.css";

interface ComposerProps {
  /** Nombre del entrenador para el placeholder ("Escribe a David…"). */
  coachDisplayName: string;
  /** Se llama tras un envío exitoso, para que el padre limpie UI si hace falta. */
  onSent?: () => void;
}

export function Composer({ coachDisplayName, onSent }: ComposerProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const body = String(formData.get("body") ?? "").trim();

    if (!body) return;

    setIsPending(true);
    setError(null);

    let result: CoachMessageActionResult;
    try {
      result = await sendMessage(formData);
    } catch {
      result = { ok: false, error: "Error inesperado. Inténtalo de nuevo." };
    } finally {
      setIsPending(false);
    }

    if (!result.ok) {
      setError(result.error);
      return;
    }

    // Éxito: limpiar el campo y notificar al padre.
    formRef.current?.reset();
    inputRef.current?.focus();
    onSent?.();
  }

  const placeholder = `Escribe a ${coachDisplayName}…`;

  return (
    <div className={styles.bar}>
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}

      <form ref={formRef} onSubmit={handleSubmit} className={styles.form} data-tour="coach-escribir">
        <input
          ref={inputRef}
          name="body"
          type="text"
          placeholder={placeholder}
          disabled={isPending}
          maxLength={2000}
          autoComplete="off"
          aria-label="Mensaje para tu entrenador"
          className={styles.input}
        />
        <button
          type="submit"
          disabled={isPending}
          aria-label="Enviar mensaje"
          className={styles.send}
        >
          {/* El prototipo usa un ícono de avión; el «enviar» de Nexo es semánticamente el mismo */}
          <Icon name="enviar" aria-hidden className={styles.sendIcon} strokeWidth={2} />
        </button>
      </form>
    </div>
  );
}
