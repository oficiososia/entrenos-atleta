import type { CSSProperties } from "react";
import Link from "next/link";

import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { cuandoEnLaLista } from "@/lib/chat/hilo";
import type { Conversacion } from "@/lib/chat/conversaciones";

import { Avatar } from "./barra-del-chat";
import styles from "./chat.module.css";

/**
 * La lista de conversaciones: una fila por conversación, con su avatar, el
 * nombre, el último mensaje (dos renglones como mucho), la hora y cuántos hay
 * sin leer. Tocar una fila empuja su conversación.
 */
export function ListaDeConversaciones({ conversaciones, hoy }: { conversaciones: readonly Conversacion[]; hoy: string }) {
  return (
    <ul className={styles.conversaciones} aria-label="Conversaciones">
      {conversaciones.map((c) => {
        const cuando = c.cuando ? cuandoEnLaLista(c.cuando, hoy) : "";
        return (
          <li key={c.id}>
            <Link href={c.href} transitionTypes={IR_AL_DETALLE} className={`pulsable-fila ${styles.fila}`} data-pieza="fila" data-sin-leer={c.sinLeer > 0 || undefined}>
              <Avatar nombre={c.nombreParaAvatar} quien={c.id === "grupo" ? "grupo" : "entrenador"} lado={52} />
              <span className={styles.filaTexto}>
                <span className={styles.filaArriba}>
                  <span className={styles.filaNombre}>{c.nombre}</span>
                  {cuando ? (
                    <time className={styles.filaHora} dateTime={c.cuando ?? undefined}>
                      {cuando}
                    </time>
                  ) : null}
                </span>
                <span className={styles.filaAbajo}>
                  <span className={styles.filaUltimo}>{c.ultimo ?? (c.id === "grupo" ? "Aún no hay mensajes en el grupo" : "Escríbele cuando quieras")}</span>
                  {c.sinLeer > 0 ? (
                    <span className={styles.insignia}>
                      <span aria-hidden>{c.sinLeer > 99 ? "99+" : c.sinLeer}</span>
                      <span className="sr-only">{c.sinLeer === 1 ? "1 mensaje sin leer" : `${c.sinLeer} mensajes sin leer`}</span>
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** La misma lista, en hueso, mientras llega. */
export function EsqueletoDeConversaciones({ filas = 2 }: { filas?: number }) {
  return (
    <ul className={styles.conversaciones} aria-hidden>
      {Array.from({ length: filas }, (_, i) => (
        <li key={i}>
          <div className={styles.fila}>
            <div className={`esqueleto ${styles.esqRedondo}`} style={{ width: 52, height: 52, "--brillo-retraso": `${i * 0.1}s` } as CSSProperties} />
            <div className={styles.filaTexto} style={{ gap: 9 }}>
              <div className={`esqueleto ${styles.esqLinea}`} style={{ width: i % 2 ? "38%" : "46%", height: 14 }} />
              <div className={`esqueleto ${styles.esqLinea}`} style={{ width: i % 2 ? "64%" : "82%" }} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
