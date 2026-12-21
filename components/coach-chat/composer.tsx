"use client";

/**
 * composer.tsx — campo de escritura + botones del canal coach↔atleta: texto,
 * foto y audio.
 *
 * Reglas de accesibilidad y tamaño táctil:
 *   - Input a 16px mínimo (evita zoom automático en iOS con viewport <320px).
 *   - Todos los botones a 44px × 44px mínimo (--touch del design system).
 *   - `<form>` nativo con `onSubmit`: Enter envía, y el botón hace submit
 *     semántico.
 *   - El error de envío se pinta DENTRO del compositor y no se traga en silencio.
 *
 * Qué puede llevar un mensaje:
 *   · texto (hasta 2000);
 *   · una FOTO (cámara): se reduce a ~1600 px al elegirla, queda como miniatura
 *     «pendiente» (se puede quitar) y se sube al enviar;
 *   · un AUDIO (micrófono, que sustituye al enviar cuando no hay nada escrito):
 *     la barra pasa a «cancelar · ● 0:12 · enviar», con tope de 5 min (al llegar
 *     se envía solo). Si el envío falla, el audio se queda como pendiente para
 *     reintentar sin volver a grabar.
 * La subida va DIRECTA del navegador al bucket privado (`chat-adjuntos-cliente`)
 * y `sendMessage` recibe solo la ruta y los metadatos, que revalida en servidor.
 *
 * Manejo de estados:
 *   1. Enviando: `isPending` bloquea los controles; el botón de enviar lleva
 *      `aria-busy` y su icono funde a un spinner.
 *   2. Error: bajo el input con `role="alert"`.
 *   3. Éxito: se limpia el campo y el adjunto. El mensaje aparece por Realtime,
 *      no por optimismo — evita duplicados si Realtime llega rápido.
 *
 * Los estilos viven en `coach-chat.module.css`. Desde Amanecer (2-nov-2026)
 * flota: vidrio, el enviar en oro y pegado al fondo del scroll del hilo.
 */

import * as React from "react";
import { Camera, Loader2, Mic, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Icon } from "@/components/ui/icon";
import { sendMessage, type CoachMessageActionResult } from "@/app/(app)/coach/actions";
import { formatearDuracion, type TipoAdjunto } from "@/lib/athlete/chat-adjuntos";
import { ErrorDeAdjunto, comprimirFoto, subirAdjunto } from "@/lib/athlete/chat-adjuntos-cliente";
import { useGrabadorAudio } from "@/components/coach-chat/use-grabador-audio";

import styles from "./coach-chat.module.css";

interface ComposerProps {
  /** El atleta: la carpeta de Storage donde sube sus fotos y audios. */
  athleteId: string;
  /** Se llama tras un envío exitoso, para que el padre limpie UI si hace falta. */
  onSent?: () => void;
  /** Texto con el que arranca el campo («Me duele …», del acceso de Hoy). */
  textoInicial?: string;
}

/** Un adjunto elegido o grabado que aún no se ha enviado. */
interface Pendiente {
  tipo: TipoAdjunto;
  blob: Blob;
  mime: string;
  durationS: number | null;
  /** Solo foto: URL local para la miniatura. */
  previewUrl: string | null;
}

export function Composer({ athleteId, onSent, textoInicial = "" }: ComposerProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [preparando, setPreparando] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [texto, setTexto] = React.useState(textoInicial);
  const [pendiente, setPendiente] = React.useState<Pendiente | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const archivoRef = React.useRef<HTMLInputElement>(null);
  const terminandoRef = React.useRef(false);
  const barraRef = React.useRef<HTMLDivElement>(null);

  // El compositor flota pegado al fondo del scroll del hilo (`.bar`, sticky):
  // si crece —la miniatura de lo pendiente, un error— taparía el último
  // mensaje. Al crecer, el scroll baja al final para hacerle sitio.
  React.useEffect(() => {
    if (!pendiente && !error) return;
    const desliza = barraRef.current?.parentElement;
    if (desliza) desliza.scrollTop = desliza.scrollHeight;
  }, [pendiente, error]);

  const grabador = useGrabadorAudio({
    onLimite: () => {
      toast.info("Audio enviado", { description: "Has llegado al máximo de 5 minutos." });
      void terminarYEnviar();
    },
  });

  // La miniatura es una URL local: se libera al quitarla o cambiarla.
  React.useEffect(() => {
    const url = pendiente?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [pendiente]);

  const ocupado = isPending || preparando;
  const hayContenido = texto.trim().length > 0 || pendiente !== null;

  async function enviar(adj: Pendiente | null) {
    const cuerpo = texto.trim();
    if (!cuerpo && !adj) return;

    setIsPending(true);
    setError(null);

    let result: CoachMessageActionResult;
    try {
      const formData = new FormData();
      formData.set("body", cuerpo);
      if (adj) {
        const subido = await subirAdjunto(athleteId, adj.blob, adj.mime, adj.tipo, adj.durationS);
        formData.set("adjunto", JSON.stringify(subido));
      }
      result = await sendMessage(formData);
    } catch (e) {
      result = {
        ok: false,
        error: e instanceof ErrorDeAdjunto ? e.message : "Error inesperado. Inténtalo de nuevo.",
      };
    } finally {
      setIsPending(false);
    }

    if (!result.ok) {
      setError(result.error);
      return;
    }

    // Éxito: limpiar el campo y notificar al padre.
    setTexto("");
    setPendiente(null);
    inputRef.current?.focus();
    onSent?.();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    void enviar(pendiente);
  }

  /* ── Foto ── */

  async function elegirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // para poder elegir la misma otra vez
    if (!archivo) return;

    setPreparando(true);
    setError(null);
    try {
      const { blob, mime } = await comprimirFoto(archivo);
      setPendiente({ tipo: "image", blob, mime, durationS: null, previewUrl: URL.createObjectURL(blob) });
    } catch (err) {
      setError(err instanceof ErrorDeAdjunto ? err.message : "No se pudo preparar la foto.");
    } finally {
      setPreparando(false);
    }
  }

  /* ── Audio ── */

  async function empezarGrabacion() {
    setError(null);
    const r = await grabador.empezar();
    if (r === "permiso-denegado") {
      toast.error("Sin permiso para el micrófono", { description: "Actívalo en los ajustes del móvil para enviar audios." });
    } else if (r === "no-disponible") {
      toast.error("No se puede grabar audio", { description: "Este dispositivo no tiene micrófono disponible." });
    }
  }

  async function terminarYEnviar() {
    if (terminandoRef.current) return;
    terminandoRef.current = true;
    setIsPending(true);
    try {
      const audio = await grabador.terminar();
      if (!audio) {
        setIsPending(false);
        toast.error("No se ha grabado nada", { description: "Mantén pulsado más de un segundo." });
        return;
      }
      const p: Pendiente = {
        tipo: "audio",
        blob: audio.blob,
        mime: audio.mime,
        durationS: audio.durationS,
        previewUrl: null,
      };
      // Queda como pendiente: si el envío falla, se reintenta sin grabar otra vez.
      setPendiente(p);
      await enviar(p);
    } finally {
      terminandoRef.current = false;
    }
  }

  /* ── Pintado ── */

  return (
    <div ref={barraRef} className={styles.bar}>
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}

      {pendiente && !grabador.grabando ? (
        <div className={styles.pendiente}>
          {pendiente.tipo === "image" && pendiente.previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob:) de la foto elegida
            <img src={pendiente.previewUrl} alt="Foto que vas a enviar" className={styles.pendienteFoto} />
          ) : (
            <span className={`vidrio-pastilla ${styles.pendienteAudio}`}>
              <Mic size={18} aria-hidden />
              Audio · {formatearDuracion(pendiente.durationS ?? 0)}
            </span>
          )}
          <button
            type="button"
            onClick={() => setPendiente(null)}
            disabled={isPending}
            aria-label={pendiente.tipo === "image" ? "Quitar la foto" : "Descartar el audio"}
            className={`pulsable ${styles.pendienteQuitar}`}
          >
            <X size={18} aria-hidden />
          </button>
        </div>
      ) : null}

      {grabador.grabando ? (
        <div className={styles.grabando} role="group" aria-label="Grabando un audio">
          <button
            type="button"
            onClick={() => grabador.cancelar()}
            disabled={isPending}
            aria-label="Cancelar la grabación"
            className={`pulsable vidrio-pastilla ${styles.accion}`}
          >
            <Trash2 size={20} aria-hidden />
          </button>
          <div className={`vidrio-pastilla ${styles.grabandoEstado}`}>
            <span className={styles.grabandoPunto} aria-hidden="true" />
            <span role="timer" className={styles.grabandoTiempo}>
              {formatearDuracion(grabador.segundos)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void terminarYEnviar()}
            disabled={isPending}
            aria-busy={isPending || undefined}
            aria-label="Enviar el audio"
            className={`pulsable boton-oro ${styles.send}`}
          >
            <Icon name="enviar" aria-hidden className={styles.sendIcon} />
            <Loader2 aria-hidden className={`animate-spin ${styles.sendSpinner}`} />
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={styles.form} data-tour="coach-escribir">
          <input
            ref={archivoRef}
            type="file"
            accept="image/*"
            onChange={(e) => void elegirFoto(e)}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => archivoRef.current?.click()}
            disabled={ocupado || pendiente !== null}
            aria-label="Adjuntar una foto"
            className={`pulsable vidrio-pastilla ${styles.accion}`}
          >
            {preparando ? <Loader2 size={20} aria-hidden className="animate-spin" /> : <Camera size={20} aria-hidden />}
          </button>
          <input
            ref={inputRef}
            name="body"
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            // Corto: a 320 «Escribe un mensaje» salía cortado (B-10); un placeholder no se corta.
            placeholder="Mensaje"
            disabled={isPending}
            maxLength={2000}
            autoComplete="off"
            aria-label="Mensaje para tu entrenador"
            className={`vidrio-pastilla ${styles.input}`}
          />
          {hayContenido || !grabador.soportado ? (
            <button
              type="submit"
              disabled={ocupado || !hayContenido}
              aria-busy={isPending || undefined}
              aria-label="Enviar mensaje"
              className={`pulsable boton-oro ${styles.send}`}
            >
              {/* El «enviar» de Nexo, con el trazo de la casa (1.75). Mientras se
                  envía, funde a un spinner en la MISMA celda (los dos montados,
                  superpuestos): el botón no cambia de tamaño y la vuelta también
                  es un fundido. Lo decide `aria-busy` en el CSS. */}
              <Icon name="enviar" aria-hidden className={styles.sendIcon} />
              <Loader2 aria-hidden className={`animate-spin ${styles.sendSpinner}`} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void empezarGrabacion()}
              disabled={ocupado}
              aria-label="Grabar un audio"
              className={`pulsable boton-oro ${styles.send}`}
            >
              <Mic size={20} aria-hidden />
            </button>
          )}
        </form>
      )}
    </div>
  );
}
