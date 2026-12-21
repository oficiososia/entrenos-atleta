"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Sheet, SheetTitulo } from "@/components/ui/sheet";
import { Icon } from "@/components/ui/icon";
import {
  textoDelCredito,
  type MediaDelEjercicio,
} from "@/lib/ejercicios/media";

import styles from "./demostracion.module.css";

/**
 * Cómo se hace un ejercicio: un bucle corto sin sonido (o una imagen) con su
 * crédito debajo, que la licencia pide.
 *
 *  · Reserva su hueco (16:9) antes de cargar: nada salta.
 *  · El póster se ve al instante; el vídeo entra por ENCIMA con un fundido
 *    cuando ya puede reproducirse (crossfade, no parpadeo a negro).
 *  · Solo se reproduce solo si el atleta no ha pedido menos movimiento y si se
 *    ve en pantalla; fuera de ella o con la app en segundo plano, se pausa.
 *    Con «reducir movimiento», se queda en el póster y el botón lo arranca.
 *  · El botón de pausa flota sobre la imagen: es la única capa con desenfoque.
 *  · Si el vídeo falla, queda el póster; si no hay nada, un aviso discreto.
 */
export function Demostracion({
  media,
  nombre,
  className,
}: {
  media: MediaDelEjercicio | null | undefined;
  nombre: string;
  className?: string;
}) {
  if (!media) return <SinDemostracion className={className} />;
  return (
    <figure className={[styles.figura, className].filter(Boolean).join(" ")}>
      {media.tipo === "video" ? (
        <Bucle media={media} nombre={nombre} />
      ) : (
        <Imagen src={media.src} nombre={nombre} />
      )}
      {media.credito ? (
        <figcaption className={styles.credito}>
          <a
            href={media.credito.licenciaUrl}
            target="_blank"
            rel="noopener noreferrer license"
          >
            {textoDelCredito(media.credito)}
          </a>
        </figcaption>
      ) : null}
    </figure>
  );
}

function SinDemostracion({ className }: { className?: string }) {
  return (
    <p
      className={[styles.sin, className].filter(Boolean).join(" ")}
      role="note"
    >
      <Icon name="fuerza" aria-hidden className={styles.sinIcono} />
      Sin vídeo de este ejercicio todavía. Pregunta a tu entrenador si dudas.
    </p>
  );
}

const sinSuscripcion = () => () => {};

/**
 * `true` solo en el cliente, ya hidratado. La media se monta entonces: si un
 * vídeo o una imagen fallan ANTES de hidratar, su `onError` no llega nunca a
 * React y el hueco se quedaba en blanco. Mientras, el marco reserva el sitio.
 */
function useMontado(): boolean {
  return useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false,
  );
}

function Imagen({ src, nombre }: { src: string; nombre: string }) {
  const montado = useMontado();
  const [fallo, setFallo] = useState(false);
  if (fallo) return <SinDemostracion />;
  if (!montado) return <div className={styles.marco} />;
  return (
    <div className={styles.marco}>
      {/* eslint-disable-next-line @next/next/no-img-element -- media del Storage, ya en su tamaño */}
      <img
        className={styles.medio}
        src={src}
        alt={`Cómo se hace: ${nombre}`}
        loading="lazy"
        decoding="async"
        onError={() => setFallo(true)}
      />
    </div>
  );
}

const MENOS_MOVIMIENTO = "(prefers-reduced-motion: reduce)";

function useMenosMovimiento(): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const mq = window.matchMedia(MENOS_MOVIMIENTO);
      mq.addEventListener("change", avisar);
      return () => mq.removeEventListener("change", avisar);
    },
    () => window.matchMedia(MENOS_MOVIMIENTO).matches,
    () => false,
  );
}

function Bucle({
  media,
  nombre,
}: {
  media: MediaDelEjercicio;
  nombre: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const montado = useMontado();
  const menosMovimiento = useMenosMovimiento();
  /** El atleta lo ha pausado o arrancado a mano: eso manda sobre lo automático. */
  const [aMano, setAMano] = useState<"play" | "pausa" | null>(null);
  const [visible, setVisible] = useState(false);
  const [enMarcha, setEnMarcha] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [posterFallo, setPosterFallo] = useState(false);

  // ¿Se ve? Fuera de pantalla no gasta batería ni datos.
  useEffect(() => {
    const v = video.current;
    if (!v || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => setVisible(Boolean(e?.isIntersecting)),
      { threshold: 0.25 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [montado, fallo]);

  const quiere = aMano === "play" || (aMano == null && !menosMovimiento);

  useEffect(() => {
    const v = video.current;
    if (!v || fallo) return;
    const reproducir = () => {
      if (quiere && visible && document.visibilityState === "visible") {
        v.play().catch(() => setEnMarcha(false));
      } else {
        v.pause();
      }
    };
    reproducir();
    document.addEventListener("visibilitychange", reproducir);
    return () => document.removeEventListener("visibilitychange", reproducir);
  }, [quiere, visible, fallo]);

  if (!montado) return <div className={styles.marco} />;
  if (fallo) {
    return media.poster && !posterFallo ? (
      <Imagen src={media.poster} nombre={nombre} />
    ) : (
      <SinDemostracion />
    );
  }

  return (
    <div className={styles.marco}>
      {media.poster && !posterFallo ? (
        // eslint-disable-next-line @next/next/no-img-element -- póster del Storage, ya en su tamaño
        <img
          className={styles.medio}
          src={media.poster}
          alt=""
          aria-hidden
          decoding="async"
          onError={() => setPosterFallo(true)}
        />
      ) : null}
      <video
        ref={video}
        className={styles.medio}
        data-en-marcha={enMarcha || undefined}
        src={media.src}
        muted
        loop
        playsInline
        preload={menosMovimiento ? "none" : "metadata"}
        aria-label={`Cómo se hace: ${nombre}`}
        onPlaying={() => setEnMarcha(true)}
        onPause={() => setEnMarcha(false)}
        onError={() => setFallo(true)}
      />
      <button
        type="button"
        className={styles.control}
        aria-label={
          enMarcha
            ? `Pausar el vídeo de ${nombre}`
            : `Reproducir el vídeo de ${nombre}`
        }
        onClick={() => setAMano(enMarcha ? "pausa" : "play")}
      >
        <svg viewBox="0 0 24 24" aria-hidden className={styles.controlIcono}>
          {enMarcha ? (
            <path d="M8 5.5v13M16 5.5v13" />
          ) : (
            <path d="M8 5.2v13.6L18.5 12Z" />
          )}
        </svg>
      </button>
    </div>
  );
}

/**
 * La miniatura de la lista (detalle de la sesión, inicio de la fuerza guiada):
 * 44 × 44 con el póster. Al tocarla, la demostración se abre en una hoja.
 * Sin media no pinta nada: en una lista, un hueco vacío por fila es ruido.
 */
export function MiniaturaDeDemostracion({
  media,
  nombre,
}: {
  media: MediaDelEjercicio | null | undefined;
  nombre: string;
}) {
  const montado = useMontado();
  const [abierta, setAbierta] = useState(false);
  const [fallo, setFallo] = useState(false);
  if (!media) return null;
  const imagen = media.tipo === "imagen" ? media.src : media.poster;
  return (
    <>
      <button
        type="button"
        className={styles.miniatura}
        aria-label={`Ver cómo se hace: ${nombre}`}
        onClick={() => setAbierta(true)}
      >
        {imagen && !fallo ? (
          montado ? (
            // eslint-disable-next-line @next/next/no-img-element -- miniatura del Storage
            <img
              src={imagen}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setFallo(true)}
            />
          ) : null
        ) : (
          <Icon name="fuerza" aria-hidden className={styles.miniaturaIcono} />
        )}
        {media.tipo === "video" ? (
          <svg viewBox="0 0 24 24" aria-hidden className={styles.miniaturaPlay}>
            <path d="M9 7v10l8-5Z" />
          </svg>
        ) : null}
      </button>
      <Sheet
        open={abierta}
        onClose={() => setAbierta(false)}
        label={`Cómo se hace: ${nombre}`}
      >
        <SheetTitulo>{nombre}</SheetTitulo>
        {abierta ? (
          <Demostracion
            media={media}
            nombre={nombre}
            className={styles.enHoja}
          />
        ) : null}
      </Sheet>
    </>
  );
}
