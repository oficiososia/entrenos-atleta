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
 *
 * Los estilos viven en `coach-chat.module.css`, compartido con `channel-thread`
 * y `composer`. Estaban en `style={{}}` en línea y por eso `/coach` no podía
 * tener breakpoints; el porqué completo está en la cabecera de ese fichero.
 */

import * as React from "react";

import type { ChannelMessage } from "@/lib/athlete/messages";
import { Icon } from "@/components/ui/icon";
import { ChannelThread } from "@/components/coach-chat/channel-thread";
import { Composer } from "@/components/coach-chat/composer";
import { AvisosDelChat } from "@/components/coach-chat/avisos-del-chat";
import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { useCoachChannelRealtime } from "@/components/coach-chat/use-coach-channel-realtime";
import { cargarMensajesAnteriores } from "@/app/(app)/coach/actions";

import styles from "./coach-chat.module.css";

interface CoachChatViewProps {
  /** Historial inicial cargado en el servidor (la última página del hilo). */
  initialMessages: ChannelMessage[];
  /** Hay mensajes más antiguos que el primero de `initialMessages`. */
  hayAnteriores?: boolean;
  /** Nombre del entrenador para la cabecera. */
  coachDisplayName: string;
  /** Iniciales del entrenador para el avatar (máx. 2 caracteres). */
  coachInitials: string;
  /** ID del atleta (para el discriminador de burbuja). */
  athleteId: string;
  /**
   * Lo que va encima de la cabecera, sobre el mismo cielo: el selector
   * Grupo · Entrenador cuando el atleta tiene grupo (`app/(app)/coach/page.tsx`).
   */
  arriba?: React.ReactNode;
  /** El campo de escribir arranca con esto (`/coach?me-duele=1`). */
  textoInicial?: string;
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
  hayAnteriores: hayAnterioresInicial = false,
  coachDisplayName,
  coachInitials,
  athleteId,
  arriba,
  textoInicial,
}: CoachChatViewProps) {
  const [messages, setMessages] = React.useState<ChannelMessage[]>(initialMessages);

  /**
   * Resincronizar cuando el padre re-renderiza con otro historial inicial.
   * (Pasa si el Server Component revalida — raro, pero hay que sostenerlo: sin
   * esto el hilo se quedaría congelado en la lista con la que se montó.)
   *
   * Esto ERA un `useEffect` que llamaba a `setMessages` en su cuerpo, y
   * `react-hooks/set-state-in-effect` lo marcaba con razón: un `setState`
   * síncrono dentro de un efecto encadena un segundo render DESPUÉS de haber
   * pintado, así que el atleta llega a ver un fotograma con el hilo viejo antes
   * del bueno. El patrón de abajo es el que documenta React para «ajustar
   * estado cuando cambian las props»: se compara la prop con la copia anterior
   * durante el render y, si difieren, se corrige ahí mismo. React descarta el
   * render a medias y reintenta con el valor nuevo sin llegar a pintar nada, de
   * modo que no hay fotograma intermedio ni efecto que ejecutar.
   *
   * La comparación es por IDENTIDAD del array, que es justo lo que se quiere:
   * mientras el servidor no mande una lista nueva, los mensajes que va
   * acumulando Realtime no se tocan.
   */
  const [historialPrevio, setHistorialPrevio] = React.useState(initialMessages);
  const [hayAnteriores, setHayAnteriores] = React.useState(hayAnterioresInicial);
  if (historialPrevio !== initialMessages) {
    setHistorialPrevio(initialMessages);
    setMessages(initialMessages);
    setHayAnteriores(hayAnterioresInicial);
  }

  /*
   * «Ver mensajes anteriores»: la pantalla abre con la última página del hilo
   * (`MENSAJES_POR_PAGINA`, `lib/athlete/messages.ts`) y esto trae la de antes
   * del más antiguo que se ve. Al meterlos por arriba se conserva lo que el
   * atleta tenía delante: se guarda la distancia al final del scroll y se
   * repone en cuanto React pinta las filas nuevas.
   */
  const deslizaRef = React.useRef<HTMLDivElement>(null);
  const distanciaAlFinal = React.useRef<number | null>(null);
  const [cargandoAnteriores, setCargandoAnteriores] = React.useState(false);
  const [falloAnteriores, setFalloAnteriores] = React.useState(false);

  async function verAnteriores() {
    const primero = messages[0];
    if (!primero || cargandoAnteriores) return;
    setCargandoAnteriores(true);
    setFalloAnteriores(false);
    const r = await cargarMensajesAnteriores({ created_at: primero.created_at, id: primero.id });
    setCargandoAnteriores(false);
    if (!r.ok) {
      setFalloAnteriores(true);
      return;
    }
    const el = deslizaRef.current;
    distanciaAlFinal.current = el ? el.scrollHeight - el.scrollTop : null;
    setHayAnteriores(r.hayAnteriores);
    setMessages((prev) => {
      const ya = new Set(prev.map((m) => m.id));
      return [...r.messages.filter((m) => !ya.has(m.id)), ...prev];
    });
  }

  React.useLayoutEffect(() => {
    const el = deslizaRef.current;
    if (el && distanciaAlFinal.current != null) {
      el.scrollTop = el.scrollHeight - distanciaAlFinal.current;
      distanciaAlFinal.current = null;
    }
  }, [messages]);

  const handleMessage = React.useCallback((message: ChannelMessage) => {
    // Solo mensajes del canal de ESTE atleta.
    if (message.athlete_id !== athleteId) return;
    setMessages((prev) => upsertMessage(prev, message));
  }, [athleteId]);

  const sinNombre = coachInitials === "?";

  // El estado del canal (en vivo o no) ya no se pinta: el punto verde de «en
  // línea» contradecía «responde en el día» (revisión del 28-oct). El canal se
  // sigue escuchando igual.
  useCoachChannelRealtime({
    onMessage: handleMessage,
    enabled: true,
  });

  return (
    <div className={styles.view}>
      {/* Amanecer (2-nov-2026): el cielo corto de arriba, detrás de la
          cabecera. Decorado: no se anuncia. */}
      <Cielo alto="corto" />

      {arriba ? <div className={styles.arriba}>{arriba}</div> : null}

      {/* Cabecera sobre el cielo: avatar grande en el azul del entrenador con
          un anillo de vidrio, el nombre en display y «Tu entrenador · responde
          en el día». «Tu entrenador» y no «entrenador/a»: la barra se lee mal y
          la BD no guarda el género del coach (solo `athletes.gender`).
          Sin nombre legible (RLS no deja leer el perfil del coach, ver
          `page.tsx`) el avatar lleva el icono «coach» en vez de un «?», y la
          línea de abajo no repite «Tu entrenador» debajo de «Tu entrenador».
          Del boceto queda fuera «Activo ahora»: no hay dato de presencia. */}
      <EntradaEscalonada className={styles.head}>
        <div aria-hidden="true" className={styles.avatar}>
          {sinNombre ? <Icon name="coach" size={26} /> : coachInitials}
        </div>
        <div className={styles.identity}>
          <h1 className={styles.name}>{coachDisplayName}</h1>
          <span className={styles.status}>
            {sinNombre ? "Responde en el día" : "Tu entrenador · responde en el día"}
          </span>
        </div>
      </EntradaEscalonada>

      {/* Franja para activar los avisos de mensajes (Web Push); casi siempre
          vacía: solo sale si hay algo que ofrecer o explicar. */}
      <AvisosDelChat />

      {/* Lo que scrollea: el hilo y, pegado abajo, el compositor flotante. El
          compositor va DENTRO del scroll (`position: sticky`) para que los
          mensajes pasen por debajo de su vidrio, y FUERA del `role="log"` para
          que lo que cambia en él (un error, el contador de la grabación) no se
          anuncie como si fuera un mensaje. */}
      <div ref={deslizaRef} className={styles.desliza}>
        {hayAnteriores ? (
          <div className={styles.anteriores}>
            <button
              type="button"
              className={`pulsable vidrio-pastilla ${styles.anterioresBoton}`}
              onClick={() => void verAnteriores()}
              disabled={cargandoAnteriores}
              aria-busy={cargandoAnteriores || undefined}
            >
              {cargandoAnteriores
                ? "Cargando…"
                : falloAnteriores
                  ? "No se pudieron cargar · Reintentar"
                  : "Ver mensajes anteriores"}
            </button>
          </div>
        ) : null}
        <div
          role="log"
          aria-label="Canal con tu entrenador"
          aria-live="polite"
          className={styles.log}
        >
          <ChannelThread messages={messages} viewerRole="athlete" />
        </div>

        <Composer athleteId={athleteId} textoInicial={textoInicial} />
      </div>
    </div>
  );
}
