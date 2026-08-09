"use client";

/**
 * coach-chat-view.tsx — vista completa del canal coach↔atleta.
 *
 * Es un Client Component porque necesita Realtime (useCoachChannelRealtime) y
 * estado de mensajes en vivo. El Server Component (`app/(app)/coach/page.tsx`)
 * carga el historial inicial y el nombre del coach; este componente solo
 * suscribe al socket y acumula mensajes nuevos encima.
 *
 * Patrón de Realtime:
 *   - Los mensajes iniciales llegan por props (carga del servidor).
 *   - Los nuevos mensajes del canal llegan por el hook y se añaden al estado.
 *   - NO hay deduplicación compleja: el hook escucha INSERT y UPDATE, y se
 *     hace `upsert` por `id` — si llega el mismo id dos veces (INSERT + UPDATE
 *     de read_at), la segunda reemplaza a la primera sin duplicar.
 */

import * as React from "react";

import type { ChannelMessage } from "@/lib/athlete/messages";
import { ChannelThread } from "@/components/coach-chat/channel-thread";
import { Composer } from "@/components/coach-chat/composer";
import { useCoachChannelRealtime } from "@/components/coach-chat/use-coach-channel-realtime";

interface CoachChatViewProps {
  /** Historial inicial cargado en el servidor. */
  initialMessages: ChannelMessage[];
  /** Nombre del entrenador para la cabecera y el placeholder. */
  coachDisplayName: string;
  /** Iniciales del entrenador para el avatar (máx. 2 caracteres). */
  coachInitials: string;
  /** ID del atleta (para el discriminador de burbuja). */
  athleteId: string;
}

/**
 * Fusiona una lista existente con un mensaje nuevo o actualizado.
 * Hace `upsert` por `id`: si el id ya existe, reemplaza; si no, añade al final.
 * Orden final: por `created_at` ascendente (la lista viene ya ordenada del
 * servidor; los nuevos van al final porque son los más recientes).
 */
function upsertMessage(
  list: ChannelMessage[],
  message: ChannelMessage,
): ChannelMessage[] {
  const idx = list.findIndex((m) => m.id === message.id);
  if (idx === -1) {
    return [...list, message];
  }
  const next = [...list];
  next[idx] = message;
  return next;
}

export function CoachChatView({
  initialMessages,
  coachDisplayName,
  coachInitials,
  athleteId,
}: CoachChatViewProps) {
  const [messages, setMessages] = React.useState<ChannelMessage[]>(initialMessages);

  // Actualizar si el padre re-renderiza con nuevos mensajes iniciales.
  // (Puede pasar si el Server Component revalida — raro, pero defensivo.)
  React.useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  const handleMessage = React.useCallback((message: ChannelMessage) => {
    // Solo mensajes del canal de ESTE atleta.
    if (message.athlete_id !== athleteId) return;
    setMessages((prev) => upsertMessage(prev, message));
  }, [athleteId]);

  const realtimeStatus = useCoachChannelRealtime({
    onMessage: handleMessage,
    enabled: true,
  });

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "var(--color-bg)",
      }}
    >
      {/* Cabecera: avatar de iniciales + nombre del coach */}
      <header
        style={{
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: "11px",
          padding: "12px 16px",
          background: "var(--color-bg)",
          borderBottom: "1px solid var(--color-border-subtle)",
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: "38px",
            height: "38px",
            borderRadius: "999px",
            background: "var(--color-brand-soft)",
            color: "var(--color-brand-text)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "14px",
            fontWeight: 700,
            flexShrink: 0,
          }}
        >
          {coachInitials}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
          <span style={{ fontSize: "15px", fontWeight: 600 }}>
            {coachDisplayName}
          </span>
          <span
            style={{
              fontSize: "11px",
              color: "var(--color-fg-subtle)",
              display: "flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            Tu entrenador
            {realtimeStatus === "live" ? (
              <>
                <span
                  aria-hidden="true"
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "999px",
                    background: "var(--color-success)",
                    display: "inline-block",
                  }}
                />
                <span className="sr-only">Canal en vivo</span>
              </>
            ) : null}
          </span>
        </div>
      </header>

      {/* Área de mensajes — con scroll propio */}
      <div
        role="log"
        aria-label="Canal con tu entrenador"
        aria-live="polite"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
        }}
      >
        <ChannelThread messages={messages} viewerRole="athlete" />
      </div>

      {/* Compositor de mensaje */}
      <Composer coachDisplayName={coachDisplayName} />
    </div>
  );
}
