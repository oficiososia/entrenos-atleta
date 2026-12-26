"use client";

/**
 * La conversación no se ha podido cargar: se dice y se ofrece «Reintentar»,
 * dentro del mismo marco (la barra con «volver» sigue ahí).
 */

import * as React from "react";
import { useRouter } from "next/navigation";

import { BarraDelChat, type BarraDelChatProps } from "./barra-del-chat";
import styles from "./chat.module.css";

export function FalloDelChat({
  barra,
  titulo = "No se ha podido cargar la conversación",
  descripcion = "Comprueba la conexión y vuelve a intentarlo.",
  conReintento = true,
}: {
  barra: BarraDelChatProps;
  titulo?: string;
  descripcion?: string;
  conReintento?: boolean;
}) {
  const router = useRouter();
  const [cargando, empezar] = React.useTransition();
  return (
    <div className={styles.pantalla} data-chat>
      <div className={styles.marco}>
        <div className={styles.cabeza}>
          <BarraDelChat {...barra} />
        </div>
        <div className={styles.hilo}>
          <div className={styles.hiloDentro}>
            <div className={styles.fallo} role="alert">
              <h2>{titulo}</h2>
              <p>{descripcion}</p>
              {conReintento ? (
                <button type="button" className={`pulsable ${styles.botonLleno}`} onClick={() => empezar(() => router.refresh())} disabled={cargando} aria-busy={cargando || undefined}>
                  {cargando ? "Cargando…" : "Reintentar"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
