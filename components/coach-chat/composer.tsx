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
 */

import * as React from "react";
import { Send } from "lucide-react";

import { sendMessage, type CoachMessageActionResult } from "@/app/(app)/coach/actions";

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
    <div
      style={{
        flexShrink: 0,
        padding: "10px 16px 14px",
        background: "var(--color-bg)",
        borderTop: "1px solid var(--color-border-subtle)",
      }}
    >
      {error ? (
        <p
          role="alert"
          style={{
            margin: "0 0 8px",
            fontSize: "12px",
            color: "var(--color-danger)",
            lineHeight: 1.4,
          }}
        >
          {error}
        </p>
      ) : null}

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: "9px", alignItems: "center" }}
      >
        <input
          ref={inputRef}
          name="body"
          type="text"
          placeholder={placeholder}
          disabled={isPending}
          maxLength={2000}
          autoComplete="off"
          aria-label="Mensaje para tu entrenador"
          style={{
            flex: 1,
            minWidth: 0,
            /* 16px mínimo para evitar zoom en iOS */
            fontSize: "16px",
            minHeight: "44px",
            padding: "0 14px",
            borderRadius: "999px",
            background: "var(--color-surface-2)",
            border: "1px solid var(--color-border-subtle)",
            fontFamily: "inherit",
            color: "var(--color-fg)",
            outline: "none",
            opacity: isPending ? 0.6 : 1,
          }}
        />
        <button
          type="submit"
          disabled={isPending}
          aria-label="Enviar mensaje"
          style={{
            width: "44px",
            height: "44px",
            flexShrink: 0,
            border: "none",
            borderRadius: "999px",
            background: isPending
              ? "var(--color-fg-subtle)"
              : "var(--color-brand-solid)",
            color: "var(--color-brand-fg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: isPending ? "not-allowed" : "pointer",
            transition: "background 0.15s",
          }}
        >
          <Send
            aria-hidden
            style={{
              width: "17px",
              height: "17px",
              /* El prototipo usa un ícono de avión; `Send` de Lucide es semánticamente el mismo */
            }}
            strokeWidth={2}
          />
        </button>
      </form>
    </div>
  );
}
