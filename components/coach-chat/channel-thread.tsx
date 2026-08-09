"use client";

/**
 * channel-thread.tsx — línea de tiempo del canal coach↔atleta.
 *
 * Adaptado del repo del coach (`components/messages/channel-thread.tsx`).
 * Diferencias relevantes con esa versión:
 *
 * - `viewerRole` es siempre `"athlete"` en este repo — el Coach nunca usa
 *   esta pantalla. Se mantiene como prop para que los tests sean explícitos.
 *
 * - Sin lógica de `CitationCard` completa: el atleta puede ver mensajes
 *   anclados (con `assignment_id`), pero no tenemos resolver de contexto de
 *   sesión aquí en F0. Se muestra una etiqueta "Sesión asociada" inline.
 *
 * - La hora va a `opacity: 0.9` (4.67:1 mínimo). El prototipo usaba `.65`
 *   (3.25:1), que cae por debajo de AA. Se corrije aquí y no en el diseño.
 *
 * - Auto-scroll al fondo cuando la lista crece (mensaje nuevo por Realtime).
 */

import * as React from "react";

import type { ChannelMessage, MessageSenderRole } from "@/lib/athlete/messages";

/* ─── Helpers de fecha ────────────────────────────────────────────────────── */

function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return "Hoy";
  if (d.toDateString() === yesterday.toDateString()) return "Ayer";
  return d.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function formatStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

function sortMessages(msgs: readonly ChannelMessage[]): ChannelMessage[] {
  return [...msgs].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
}

/* ─── Component ──────────────────────────────────────────────────────────── */

interface ChannelThreadProps {
  messages: readonly ChannelMessage[];
  /**
   * Rol del visor. Siempre `"athlete"` en esta app; se expone como prop
   * para poder testear los dos lados de la burbuja sin cambiar el componente.
   */
  viewerRole: MessageSenderRole;
}

export function ChannelThread({ messages, viewerRole }: ChannelThreadProps) {
  /**
   * Items ordenados con su separador de día calculado UNA vez. Hacerlo
   * dentro del `map` con una variable reasignable rompería renders concurrentes
   * (React puede reintentar un render a medias y la variable empezaría sucia).
   */
  const items = React.useMemo(() => {
    const ordered = sortMessages(messages);
    return ordered.map((message, i) => {
      const day = dayLabel(message.created_at);
      const previousDay = i > 0 ? dayLabel(ordered[i - 1].created_at) : "";
      return { message, day, showDay: day !== previousDay };
    });
  }, [messages]);

  const endRef = React.useRef<HTMLDivElement>(null);

  // Scroll al fondo cuando entra un mensaje nuevo.
  // Se usa `items.length`, no el array — reordenar sin añadir no debe
  // saltar la vista mientras el atleta lee algo de más arriba.
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [items.length]);

  if (items.length === 0) {
    return (
      <div
        className="flex flex-1 items-center justify-center p-6 text-center"
        role="status"
      >
        <p
          style={{
            maxWidth: "22rem",
            fontSize: "13px",
            lineHeight: 1.5,
            color: "var(--color-fg-muted)",
          }}
        >
          Aún no tienes mensajes con tu entrenador. Escribe abajo para empezar.
        </p>
      </div>
    );
  }

  return (
    <ol
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        padding: "14px 16px",
        margin: 0,
        listStyle: "none",
      }}
    >
      {items.map(({ message: m, day, showDay }) => {
        const mine = m.sender_role === viewerRole;

        return (
          <React.Fragment key={m.id}>
            {showDay && day ? (
              <li
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  margin: "4px 0",
                }}
                aria-hidden="true"
              >
                <span
                  style={{
                    height: "1px",
                    flex: 1,
                    background: "var(--color-border)",
                  }}
                />
                <span
                  style={{
                    fontSize: "10px",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: "var(--color-fg-subtle)",
                  }}
                >
                  {day}
                </span>
                <span
                  style={{
                    height: "1px",
                    flex: 1,
                    background: "var(--color-border)",
                  }}
                />
              </li>
            ) : null}

            <li
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "3px",
                maxWidth: "82%",
                alignItems: mine ? "flex-end" : "flex-start",
                alignSelf: mine ? "flex-end" : "flex-start",
              }}
            >
              {/* Etiqueta de autor + hora */}
              <span
                style={{
                  fontSize: "10px",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "var(--color-fg-subtle)",
                }}
              >
                {mine ? "Tú" : "Tu entrenador"}
                {m.created_at ? ` · ${formatStamp(m.created_at)}` : null}
              </span>

              {/* Burbuja */}
              <div
                style={{
                  padding: "10px 13px",
                  borderRadius: mine
                    ? "14px 14px 4px 14px"
                    : "14px 14px 14px 4px",
                  background: mine
                    ? "var(--color-brand-soft)"
                    : "var(--color-surface)",
                  border: mine ? "none" : "1px solid var(--color-border)",
                  color: "var(--color-fg)",
                }}
              >
                {/* Sesión anclada: mostrar indicador */}
                {m.assignment_id ? (
                  <div
                    style={{
                      marginBottom: "6px",
                      paddingLeft: "8px",
                      borderLeft: "2px solid var(--color-brand-text)",
                      fontSize: "11px",
                      color: "var(--color-fg-muted)",
                    }}
                  >
                    Sesión asociada
                  </div>
                ) : null}

                <p
                  style={{
                    margin: 0,
                    fontSize: "13.5px",
                    lineHeight: 1.45,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}
                >
                  {m.body}
                </p>
              </div>
            </li>
          </React.Fragment>
        );
      })}
      <div ref={endRef} />
    </ol>
  );
}
