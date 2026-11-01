"use client";

/**
 * adjunto-mensaje.tsx — la foto o el audio de una burbuja del chat.
 *
 * Los ficheros viven en el bucket PRIVADO `chat-adjuntos`; la fila del mensaje
 * solo guarda la ruta. Aquí se firma una URL (~1 h, con caché por ruta en
 * `chat-adjuntos-cliente.ts`) y se pinta:
 *   · foto  → miniatura de tamaño fijo (la burbuja no salta al cargar) que, al
 *     tocarla, se abre grande en un `<dialog>` modal;
 *   · audio → reproductor propio: play/pausa de 44, barra de avance y tiempo.
 *     La duración sale de la columna `attachment_duration_s`, NO del fichero:
 *     un WebM grabado por Chrome no trae la duración en la cabecera y el
 *     elemento `<audio>` la da como `Infinity`.
 * Sirve igual para lo que manda el atleta que para lo que manda el entrenador.
 */

import * as React from "react";
import { Pause, Play } from "lucide-react";

import { Icon } from "@/components/ui/icon";
import { formatearDuracion } from "@/lib/athlete/chat-adjuntos";
import { urlFirmadaDe } from "@/lib/athlete/chat-adjuntos-cliente";
import type { ChannelMessage } from "@/lib/athlete/messages";

import styles from "./coach-chat.module.css";

/** La URL firmada de una ruta. `cargando` hasta que responde; `url: null` si falló. */
function useUrlFirmada(path: string) {
  const [res, setRes] = React.useState<{ path: string; url: string | null } | null>(null);
  React.useEffect(() => {
    let vigente = true;
    void urlFirmadaDe(path).then((url) => {
      if (vigente) setRes({ path, url });
    });
    return () => {
      vigente = false;
    };
  }, [path]);
  const lista = res?.path === path;
  return { cargando: !lista, url: lista ? res.url : null };
}

export function AdjuntoMensaje({
  mensaje,
  autor,
}: {
  mensaje: Pick<
    ChannelMessage,
    "attachment_path" | "attachment_kind" | "attachment_duration_s"
  >;
  /** «Tú» / «Tu entrenador»: para el texto alternativo. */
  autor: string;
}) {
  const path = mensaje.attachment_path;
  if (!path) return null;
  if (mensaje.attachment_kind === "image") return <Foto path={path} autor={autor} />;
  if (mensaje.attachment_kind === "audio") {
    return <ReproductorAudio path={path} duracion={mensaje.attachment_duration_s} />;
  }
  return null;
}

/* ── Foto ─────────────────────────────────────────────────────────────────── */

function Foto({ path, autor }: { path: string; autor: string }) {
  const { cargando, url } = useUrlFirmada(path);
  const visor = React.useRef<HTMLDialogElement>(null);
  const [fallo, setFallo] = React.useState(false);

  if (!cargando && (!url || fallo)) {
    return <div className={styles.fotoHueco}>No se pudo cargar la foto</div>;
  }
  if (cargando || !url) {
    return <div className={`esqueleto ${styles.fotoHueco}`} aria-hidden="true" />;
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
        <img src={url} alt={`Foto enviada por ${autor}`} className={styles.fotoImg} onError={() => setFallo(true)} />
      </button>

      <dialog
        ref={visor}
        className={styles.visor}
        aria-label="Foto"
        onClick={(e) => {
          // Un toque fuera de la foto (el fondo) la cierra.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- ídem */}
        <img src={url} alt={`Foto enviada por ${autor}`} className={styles.visorImg} />
        <button
          type="button"
          className={`pulsable ${styles.visorCerrar}`}
          aria-label="Cerrar la foto"
          onClick={() => visor.current?.close()}
        >
          <Icon name="cerrar" size={20} aria-hidden />
        </button>
      </dialog>
    </>
  );
}

/* ── Audio ────────────────────────────────────────────────────────────────── */

/** El que suena ahora: al dar play a otro, éste se pausa. */
let sonando: HTMLAudioElement | null = null;

function ReproductorAudio({ path, duracion }: { path: string; duracion: number | null }) {
  const { cargando, url } = useUrlFirmada(path);
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const [reproduciendo, setReproduciendo] = React.useState(false);
  const [tiempo, setTiempo] = React.useState(0);
  const [fallo, setFallo] = React.useState(false);

  const total = duracion && duracion > 0 ? duracion : 0;

  async function alternar() {
    const a = audioRef.current;
    if (!a) return;
    if (!a.paused) {
      a.pause();
      return;
    }
    if (sonando && sonando !== a) sonando.pause();
    try {
      await a.play();
      setFallo(false);
    } catch {
      // URL caducada o sin red: se pide otra firma y se reintenta una vez.
      const nueva = await urlFirmadaDe(path);
      if (nueva && nueva !== a.src) {
        a.src = nueva;
        try {
          await a.play();
          return;
        } catch {
          /* cae al aviso */
        }
      }
      setFallo(true);
    }
  }

  const avance = total > 0 ? Math.min(1, tiempo / total) : 0;

  return (
    <div className={styles.audio}>
      <button
        type="button"
        className={`pulsable ${styles.audioBoton}`}
        onClick={() => void alternar()}
        disabled={cargando || !url}
        aria-label={reproduciendo ? "Pausar el audio" : "Reproducir el audio"}
      >
        {reproduciendo ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
      </button>
      <div className={styles.audioPista} aria-hidden="true">
        <div className={styles.audioAvance} style={{ transform: `scaleX(${avance})` }} />
      </div>
      <span className={styles.audioTiempo}>
        {fallo || (!cargando && !url)
          ? "No se pudo cargar"
          : formatearDuracion(reproduciendo || tiempo > 0 ? tiempo : total)}
      </span>
      {url ? (
        <audio
          ref={audioRef}
          src={url}
          preload="none"
          onPlay={(e) => {
            sonando = e.currentTarget;
            setReproduciendo(true);
          }}
          onPause={() => setReproduciendo(false)}
          onEnded={() => {
            setReproduciendo(false);
            setTiempo(0);
          }}
          onTimeUpdate={(e) => setTiempo(e.currentTarget.currentTime)}
        />
      ) : null}
    </div>
  );
}
