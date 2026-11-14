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
 *
 * Amanecer (2-nov-2026): la burbuja del entrenador es de vidrio y la tuya va
 * en `--color-mia`. Del boceto quedan fuera las reacciones y el «escribiendo»:
 * el canal no guarda ni una cosa ni la otra.
 *
 * Los estilos viven en `coach-chat.module.css`. El lado de la burbuja, que era
 * un ternario `mine ?` dentro de `style={{}}`, es ahora un par de
 * modificadores (`rowMine`/`rowTheirs`, `bubbleMine`/`bubbleTheirs`).
 */

import * as React from "react";

import type { ChannelMessage, MessageSenderRole } from "@/lib/athlete/messages";
import { tieneAdjunto } from "@/lib/athlete/chat-adjuntos";
import { AdjuntoMensaje } from "@/components/coach-chat/adjunto-mensaje";

import styles from "./coach-chat.module.css";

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

  const endRef = React.useRef<HTMLLIElement>(null);
  // El más reciente al abrir: los que lleguen DESPUÉS entran con fundido. Por
  // fecha y no por posición: «Ver mensajes anteriores» mete filas por arriba y
  // con un índice el historial de abajo se tomaría por nuevo.
  const [ultimoAlAbrir] = React.useState(() => items.at(-1)?.message.created_at ?? "");
  const ultimoId = items.at(-1)?.message.id ?? null;

  // Al abrir, el historial ya está abajo del todo (sin animar); al llegar uno
  // nuevo, el desplazamiento es suave, salvo con reduced-motion (instantáneo:
  // un `behavior: "smooth"` explícito no lo frena el `scroll-behavior: auto`
  // de `globals.css`, hay que pedirlo así).
  const yaAbierto = React.useRef(false);

  // Scroll al fondo cuando entra un mensaje nuevo (cambia el ÚLTIMO).
  // Se usa su id, no el array ni la longitud: reordenar sin añadir, o cargar
  // los anteriores por arriba, no debe saltar la vista mientras el atleta lee
  // algo de más arriba.
  // OJO: no hay lógica de «no bajar si está leyendo arriba»: un mensaje nuevo
  // siempre baja hasta el final, como antes de la fase 5.
  React.useEffect(() => {
    const suave =
      yaAbierto.current && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    yaAbierto.current = true;
    endRef.current?.scrollIntoView({ block: "end", behavior: suave ? "smooth" : "auto" });
  }, [ultimoId]);

  if (items.length === 0) {
    return (
      <div
        className="flex flex-1 items-center justify-center p-6 text-center"
        role="status"
      >
        <p className={styles.emptyText}>
          Aún no tienes mensajes con tu entrenador.
        </p>
      </div>
    );
  }

  return (
    <ol className={styles.list}>
      {items.map(({ message: m, day, showDay }, i) => {
        const mine = m.sender_role === viewerRole;
        // Una TANDA: mismo autor, mismo día y menos de 10 min desde el
        // anterior. Su autor y su hora se dicen una vez, en el primero; en los
        // demás solo los oye el lector de pantalla (26-oct-2026: «TÚ · 16:53»
        // encima de cada mensaje era ruido).
        const previo = i > 0 ? items[i - 1].message : null;
        const enTanda =
          !showDay &&
          previo != null &&
          previo.sender_role === m.sender_role &&
          previo.created_at != null &&
          m.created_at != null &&
          new Date(m.created_at).getTime() - new Date(previo.created_at).getTime() < 10 * 60_000;
        // Los que llegan con la conversación ya abierta entran desde abajo con
        // fundido (`.rowNuevo`); el historial que ya estaba, quieto.
        const nuevo = ultimoAlAbrir !== "" && m.created_at > ultimoAlAbrir;

        return (
          <React.Fragment key={m.id}>
            {showDay && day ? (
              <li className={styles.daySep} aria-hidden="true">
                <span className={`vidrio-pastilla ${styles.dayLabel}`}>{day}</span>
              </li>
            ) : null}

            <li
              className={`${styles.row} ${mine ? styles.rowMine : styles.rowTheirs}${enTanda ? ` ${styles.rowEnTanda}` : ""}${nuevo ? ` ${styles.rowNuevo}` : ""}`}
            >
              {/* Etiqueta de autor + hora */}
              <span className={enTanda ? "sr-only" : styles.meta}>
                {mine ? "Tú" : "Tu entrenador"}
                {m.created_at ? ` · ${formatStamp(m.created_at)}` : null}
              </span>

              {/* Burbuja */}
              <div
                className={`${styles.bubble} ${mine ? styles.bubbleMine : `vidrio ${styles.bubbleTheirs}`}${m.attachment_kind === "image" && tieneAdjunto(m) ? ` concentrica ${styles.bubbleFoto}` : ""}`}
              >
                {/* Sesión anclada: mostrar indicador */}
                {m.assignment_id ? (
                  <div className={styles.pinned}>Sesión asociada</div>
                ) : null}

                {/* Foto o audio (el del entrenador también). */}
                {tieneAdjunto(m) ? (
                  <AdjuntoMensaje mensaje={m} autor={mine ? "Tú" : "Tu entrenador"} />
                ) : null}

                {/* Un mensaje con adjunto puede ir sin texto. */}
                {m.body ? (
                  <p className={`${styles.body}${tieneAdjunto(m) ? ` ${styles.bodyConAdjunto}` : ""}`}>
                    {m.body}
                  </p>
                ) : null}
              </div>
            </li>
          </React.Fragment>
        );
      })}
      {/* `.fin` lleva un `scroll-margin-bottom` enorme: el compositor flota
          debajo (sticky, dentro del mismo scroll), y así «bajar al final» baja
          del todo y no deja el último mensaje tapado por su vidrio. */}
      <li ref={endRef} className={styles.fin} aria-hidden="true" />
    </ol>
  );
}
