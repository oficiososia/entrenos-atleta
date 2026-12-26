/**
 * Las piezas del hilo que comparten los dos chats: el texto de un mensaje (con
 * sus enlaces), la fila con su burbuja, el separador de día, la raya de
 * nuevos, el estado de lo que mando y «Reintentar».
 */

import * as React from "react";
import { Clock3 } from "lucide-react";

import type { EstadoDelEnvio } from "@/lib/chat/envios";
import { soloEmojis, trocear } from "@/lib/chat/texto";

import { llegaLaBurbuja } from "./entrada";

import styles from "./chat.module.css";

/**
 * El texto de un mensaje. SIEMPRE como texto de React (nunca HTML): lo único
 * que no es texto llano son los enlaces http(s) que decide `trocear`, que se
 * abren fuera y sin dar a la otra página ni la referencia ni la ventana.
 */
export function TextoDelMensaje({ texto, className }: { texto: string; className?: string }) {
  const trozos = React.useMemo(() => trocear(texto), [texto]);
  return (
    <p className={className ? `${styles.texto} ${className}` : styles.texto}>
      {trozos.map((t, i) =>
        t.tipo === "enlace" ? (
          <a key={i} href={t.href} target="_blank" rel="noopener noreferrer" className={styles.enlace} onClick={(e) => e.stopPropagation()}>
            {t.texto}
          </a>
        ) : (
          <React.Fragment key={i}>{t.texto}</React.Fragment>
        ),
      )}
    </p>
  );
}

export function SeparadorDeDia({ dia, hora, cuando }: { dia: string; hora: string; cuando: string }) {
  return (
    <li className={styles.dia} data-pieza="dia">
      {dia} <time dateTime={cuando}>{hora}</time>
    </li>
  );
}

export function RayaDeNuevos({ cuantos }: { cuantos: number }) {
  return <li className={styles.nuevos}>{cuantos === 1 ? "1 mensaje nuevo" : `${cuantos} mensajes nuevos`}</li>;
}

export interface FilaDeMensajeProps {
  mio: boolean;
  primero: boolean;
  ultimo: boolean;
  /** Acaba de llegar o de salir: entra con su salto. */
  recien?: boolean;
  /** Con columna de avatar (grupo). El avatar se pinta en el último de la tanda. */
  avatar?: React.ReactNode;
  /** El nombre sobre el primero de una tanda ajena (grupo). */
  autor?: React.ReactNode;
  /** Lo que oye el lector antes del mensaje: quién y a qué hora. */
  paraLector: string;
  /** El texto, para saber si es solo emojis. */
  texto?: string;
  estado?: EstadoDelEnvio;
  foto?: boolean;
  /** Tocar la burbuja (grupo: abre responder y borrar). */
  alTocar?: () => void;
  /** Dentro de la burbuja, a su lado (el botón de acciones para teclado). */
  junto?: React.ReactNode;
  children: React.ReactNode;
  /** Bajo la burbuja: el estado, «Reintentar», las acciones. */
  debajo?: React.ReactNode;
}

export function FilaDeMensaje({ mio, primero, ultimo, recien, avatar, autor, paraLector, texto, estado, foto, alTocar, junto, children, debajo }: FilaDeMensajeProps) {
  const emojis = texto && !foto ? soloEmojis(texto) : 0;
  return (
    <li className={styles.m} data-mio={mio || undefined} data-primero={primero || undefined} data-ultimo={ultimo || undefined} data-recien={recien || undefined}>
      {avatar !== undefined && !mio ? <span className={styles.hueco}>{ultimo ? avatar : null}</span> : null}
      <div className={styles.col}>
        {autor && primero && !mio ? <span className={styles.autor}>{autor}</span> : null}
        <span className="sr-only">{paraLector}</span>
        {/* La burbuja no es un botón: dentro puede haber enlaces. Tocarla abre
            las acciones; con teclado se llega por `junto`. */}
        <div
          // La entrada es un añadido: la burbuja ya está dibujada (`./entrada.ts`).
          ref={recien ? llegaLaBurbuja : undefined}
          className={styles.b}
          data-pieza="burbuja"
          data-estado={estado}
          data-emojis={emojis || undefined}
          data-foto={foto || undefined}
          onClick={alTocar}
        >
          {children}
          {junto}
        </div>
        {debajo}
      </div>
    </li>
  );
}

/** Bajo mi último mensaje: «Enviando…», «Enviado» o «Leído 21:05». */
export function EstadoDelMensaje({ estado, leido }: { estado: "enviando" | "enviado"; leido?: string | null }) {
  return (
    <span className={styles.estado}>
      {estado === "enviando" ? (
        <>
          <Clock3 size={12} aria-hidden />
          Enviando…
        </>
      ) : leido ? (
        `Leído ${leido}`
      ) : (
        "Enviado"
      )}
    </span>
  );
}

/** En la burbuja que falló: lo dice y deja reintentar. El texto no se pierde. */
export function Reintentar({ onReintentar, motivo }: { onReintentar: () => void; motivo?: string | null }) {
  // El motivo solo se lee en voz alta si añade algo («Sin conexión», «La foto
  // pesa demasiado»): «no se pudo enviar» ya lo dice el botón.
  const dice = motivo && !/^no se (ha )?(podido|pudo) enviar/i.test(motivo.trim()) ? motivo.trim().replace(/\.$/, "") : null;
  return (
    <button type="button" className={`pulsable ${styles.reintentar}`} onClick={onReintentar}>
      <span className={styles.bola} aria-hidden>
        !
      </span>
      <span>
        No se ha enviado
        {dice ? <span className="sr-only">: {dice}</span> : null} · Reintentar
      </span>
    </button>
  );
}
