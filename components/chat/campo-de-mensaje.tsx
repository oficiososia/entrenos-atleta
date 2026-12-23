"use client";

/**
 * El campo de escribir: crece hasta cinco renglones y luego se desplaza por
 * dentro; «Intro» envía (`enterkeyhint="send"`; con Mayús, salto de línea);
 * enviar solo se enciende cuando hay algo que mandar. A la izquierda va «+»
 * (lo que ponga cada chat) y, si el chat lo pide, otra cosa en el sitio de
 * enviar mientras el campo está vacío (el micrófono del entrenador).
 */

import * as React from "react";
import { ArrowUp } from "lucide-react";

import styles from "./chat.module.css";

export const MAX_DEL_MENSAJE = 2000;

export interface CampoDeMensajeProps {
  valor: string;
  onCambio: (valor: string) => void;
  /** Se llama con «Intro» o con el botón, solo si `puedeEnviar`. */
  onEnviar: () => void;
  puedeEnviar: boolean;
  placeholder: string;
  /** Nombre accesible del campo («Mensaje para Dani»). */
  etiqueta: string;
  /** El botón de adjuntar. */
  mas?: React.ReactNode;
  /** En el sitio de enviar cuando no hay nada escrito. */
  enVacio?: React.ReactNode;
  campoRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** Para el recorrido de bienvenida (`data-tour`). */
  tour?: string;
}

export function CampoDeMensaje({ valor, onCambio, onEnviar, puedeEnviar, placeholder, etiqueta, mas, enVacio, campoRef, tour }: CampoDeMensajeProps) {
  const propio = React.useRef<HTMLTextAreaElement>(null);
  const ref = campoRef ?? propio;

  // Crece con lo escrito; el tope de cinco renglones lo pone el CSS.
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [valor, ref]);

  function enviar(e?: React.FormEvent) {
    e?.preventDefault();
    if (puedeEnviar) onEnviar();
  }

  return (
    <form className={styles.escribir} onSubmit={enviar} data-tour={tour}>
      {mas}
      <div className={styles.campo}>
        <textarea
          ref={ref}
          className={styles.entrada}
          rows={1}
          value={valor}
          onChange={(e) => onCambio(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) enviar(e);
          }}
          name="mensaje"
          placeholder={placeholder}
          aria-label={etiqueta}
          enterKeyHint="send"
          autoComplete="off"
          autoCapitalize="sentences"
          maxLength={MAX_DEL_MENSAJE}
        />
        {!puedeEnviar && enVacio ? (
          enVacio
        ) : (
          <button type="submit" className={styles.enviar} disabled={!puedeEnviar} aria-label="Enviar">
            <span>
              <ArrowUp size={18} strokeWidth={2.6} aria-hidden />
            </span>
          </button>
        )}
      </div>
    </form>
  );
}
