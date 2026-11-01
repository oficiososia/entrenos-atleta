"use client";

/**
 * use-coach-channel-realtime.ts — suscripción Realtime al canal del atleta.
 *
 * Espejo del hook del repo del coach (`components/messages/use-messages-realtime.ts`),
 * adaptado al atleta:
 *
 * - MISMO patrón de `getSession()` → `setAuth()` antes de suscribir. Sin ese
 *   paso el socket se une con la anon key, la RLS no pasa ninguna fila y todo
 *   parece funcionar (SUBSCRIBED) pero no llega nada — verificado en ambos repos.
 *
 * - ÚNICO canal por instancia (`useId` → topic único). Evita colisiones entre
 *   StrictMode (doble montaje en desarrollo) y cualquier caso futuro de dos
 *   suscripciones vivas.
 *
 * - Escucha INSERT y UPDATE (event: "*"). El INSERT es el mensaje nuevo del
 *   coach; el UPDATE es `read_at`, que confirma que el coach leyó los del atleta
 *   (útil si se añade "leído" visual más adelante, y ya está escuchando).
 *
 * - DEGRADACIÓN silenciosa. Si el socket no conecta, `status` = "connecting" y
 *   la pantalla sigue funcionando con los datos del carga inicial. Mejor un
 *   canal que no parpadea que uno que bloquea.
 */

import * as React from "react";

import { createClient } from "@/lib/supabase/client";
import type { ChannelMessage } from "@/lib/athlete/messages";

export type RealtimeStatus = "connecting" | "live" | "off";

interface UseCoachChannelRealtimeOptions {
  /** Se llama con cada fila nueva o modificada, ya normalizada. */
  onMessage: (message: ChannelMessage) => void;
  /** Permite apagarlo (p.ej. si la feature no está disponible). */
  enabled?: boolean;
}

/**
 * Parsea una fila cruda de Realtime al tipo `ChannelMessage`.
 * Devuelve null si la fila no tiene las columnas mínimas para pintarse.
 */
function parseRow(row: unknown): ChannelMessage | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  if (
    typeof r.id !== "string" ||
    typeof r.athlete_id !== "string" ||
    typeof r.sender_role !== "string" ||
    typeof r.body !== "string" ||
    typeof r.created_at !== "string"
  ) {
    return null;
  }
  if (r.sender_role !== "coach" && r.sender_role !== "athlete") return null;
  return {
    id: r.id,
    athlete_id: r.athlete_id,
    assignment_id: typeof r.assignment_id === "string" ? r.assignment_id : null,
    sender_user_id: typeof r.sender_user_id === "string" ? r.sender_user_id : null,
    sender_role: r.sender_role as "coach" | "athlete",
    body: r.body,
    created_at: r.created_at,
    read_at: typeof r.read_at === "string" ? r.read_at : null,
    broadcast_id: typeof r.broadcast_id === "string" ? r.broadcast_id : null,
    attachment_path: typeof r.attachment_path === "string" ? r.attachment_path : null,
    attachment_kind:
      r.attachment_kind === "image" || r.attachment_kind === "audio" ? r.attachment_kind : null,
    attachment_mime: typeof r.attachment_mime === "string" ? r.attachment_mime : null,
    attachment_bytes: typeof r.attachment_bytes === "number" ? r.attachment_bytes : null,
    attachment_duration_s:
      typeof r.attachment_duration_s === "number" ? r.attachment_duration_s : null,
  };
}

export function useCoachChannelRealtime({
  onMessage,
  enabled = true,
}: UseCoachChannelRealtimeOptions): RealtimeStatus {
  const [connected, setConnected] = React.useState(false);

  /**
   * Topic único por instancia del hook: evita colisiones en StrictMode y en
   * cualquier montaje doble. `useId` es estable entre renders de la misma
   * instancia y distinto entre instancias.
   */
  const topic = `athlete-coach-channel:${React.useId()}`;

  /**
   * El callback vive en una ref para que cambiar su identidad (p.ej. al
   * reordenar los mensajes) no derribe y reabra el websocket.
   */
  const handlerRef = React.useRef(onMessage);
  React.useEffect(() => {
    handlerRef.current = onMessage;
  }, [onMessage]);

  React.useEffect(() => {
    if (!enabled) return;

    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    void (async () => {
      // OBLIGATORIO antes de suscribir: el socket necesita el JWT del usuario
      // (no la anon key) para que la RLS de Realtime evalúe correctamente las
      // policies de SELECT. Sin `setAuth()` el canal dice SUBSCRIBED pero no
      // entrega nada — verificado en el repo hermano (entrenos-online).
      await supabase.auth.getSession();
      if (cancelled) return;
      await supabase.realtime.setAuth();
      if (cancelled) return;

      channel = supabase
        .channel(topic)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "coach_athlete_messages",
          },
          (payload) => {
            const message = parseRow(payload.new);
            if (message) handlerRef.current(message);
          },
        )
        .subscribe((state) => {
          setConnected(state === "SUBSCRIBED");
        });
    })();

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [enabled, topic]);

  if (!enabled) return "off";
  return connected ? "live" : "connecting";
}
