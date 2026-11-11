"use client";

import { useRef, useState } from "react";

import styles from "./grupo.module.css";

/**
 * La foto de un anuncio del entrenador (el tablón fundido en el chat), con su visor a pantalla completa (el patrón
 * de la foto del chat, `components/coach-chat/adjunto-mensaje.tsx`). La URL
 * llega YA firmada del servidor; si no se pudo firmar o la imagen no carga
 * (caducó, se borró), se dice: un hueco vacío parecería que no hay foto.
 */
export function FotoDelAnuncio({ url, autor }: { url: string | null; autor: string }) {
  const visor = useRef<HTMLDialogElement>(null);
  const [fallo, setFallo] = useState(false);

  if (!url || fallo) {
    return <div className={styles.fotoHueco}>No se pudo cargar la foto</div>;
  }

  return (
    <>
      <button
        type="button"
        className={`pulsable ${styles.fotoBoton}`}
        onClick={() => visor.current?.showModal()}
        aria-label={`Abrir la foto de ${autor}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada de Storage, de tamaño desconocido: next/image pide medidas y un dominio fijo */}
        <img src={url} alt={`Foto publicada por ${autor}`} className={styles.fotoImg} onError={() => setFallo(true)} />
      </button>
      <dialog
        ref={visor}
        className={styles.visor}
        aria-label="Foto"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- la misma URL firmada, a tamaño completo */}
        <img src={url} alt={`Foto publicada por ${autor}`} className={styles.visorImg} onClick={() => visor.current?.close()} />
      </dialog>
    </>
  );
}
