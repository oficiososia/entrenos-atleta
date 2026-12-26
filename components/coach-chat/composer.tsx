"use client";

/**
 * composer.tsx — el campo de escribir del canal con el entrenador: texto, una
 * foto y un audio (lo que el canal admite hoy; nada más).
 *
 * No envía: PREPARA lo que se va a mandar y se lo da a la vista (`onEnviar`),
 * que lo pone al momento en el hilo como «Enviando» y lo manda
 * (`coach-chat-view.tsx`, bandeja de salida). Por eso aquí no hay ni «enviando»
 * ni error de envío: si falla, lo dice la burbuja, con su «Reintentar».
 *
 *   · FOTO («+»): se reduce a ~1600 px al elegirla y queda como pendiente (se
 *     puede quitar) hasta que se envía, con texto o sin él.
 *   · AUDIO (el micrófono ocupa el sitio de enviar mientras no hay nada
 *     escrito): la barra pasa a «descartar · ● 0:12 · enviar», con tope de
 *     5 min (al llegar, sale solo). Descartar una grabación de más de cinco
 *     segundos se pregunta una vez («¿Descartar la grabación?» · «Seguir» /
 *     «Descartar»): un audio largo no se tira con un toque de más. Mientras
 *     se pregunta se sigue grabando; si en ese rato se llega al tope, el
 *     audio se para y espera la respuesta (no sale solo).
 *
 * La subida va DIRECTA del navegador al bucket privado y `sendMessage` recibe
 * solo la ruta y los metadatos, que revalida en servidor.
 */

import * as React from "react";
import { ArrowUp, Loader2, Mic, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { CampoDeMensaje } from "@/components/chat/campo-de-mensaje";
import { useGrabadorAudio, type AudioGrabado } from "@/components/coach-chat/use-grabador-audio";
import { formatearDuracion, type TipoAdjunto } from "@/lib/athlete/chat-adjuntos";
import { ErrorDeAdjunto, comprimirFoto } from "@/lib/athlete/chat-adjuntos-cliente";

import chat from "@/components/chat/chat.module.css";

/** Un adjunto elegido o grabado, todavía en el móvil. */
export interface AdjuntoLocal {
  tipo: TipoAdjunto;
  blob: Blob;
  mime: string;
  durationS: number | null;
  /** Solo foto: URL local para verla antes de que suba. */
  previewUrl: string | null;
}

/** Lo que se manda de una vez. */
export interface ContenidoParaElEntrenador {
  texto: string;
  adjunto: AdjuntoLocal | null;
}

/** Hasta aquí, descartar es un toque: es un audio que se acaba de empezar. */
export const SEGUNDOS_SIN_PREGUNTAR = 5;

interface ComposerProps {
  texto: string;
  onTexto: (texto: string) => void;
  onEnviar: (contenido: ContenidoParaElEntrenador) => void;
  /** «Mensaje para Dani…»: el nombre de pila, o nada si no se sabe. */
  nombreCorto: string | null;
  campoRef: React.RefObject<HTMLTextAreaElement | null>;
}

export function Composer({ texto, onTexto, onEnviar, nombreCorto, campoRef }: ComposerProps) {
  const [preparando, setPreparando] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pendiente, setPendiente] = React.useState<AdjuntoLocal | null>(null);
  const archivoRef = React.useRef<HTMLInputElement>(null);
  const terminando = React.useRef(false);

  // «¿Descartar la grabación?»: abierta o no, y el audio que se paró solo (por
  // llegar al tope) mientras se preguntaba.
  const [confirmando, setConfirmando] = React.useState(false);
  const [retenido, setRetenido] = React.useState<AudioGrabado | null>(null);
  const confirmandoRef = React.useRef(false);
  React.useEffect(() => {
    confirmandoRef.current = confirmando;
  }, [confirmando]);
  const papeleraRef = React.useRef<HTMLButtonElement>(null);

  const grabador = useGrabadorAudio({
    onLimite: () => {
      if (confirmandoRef.current) {
        // Se está decidiendo si tirarlo: no sale solo. Se para y espera.
        void grabador.terminar().then(setRetenido);
        return;
      }
      toast.info("Audio enviado", { description: "Has llegado al máximo de 5\u00a0minutos." });
      void terminarYEnviar();
    },
  });

  const hayContenido = texto.trim().length > 0 || pendiente !== null;

  function enviar() {
    const cuerpo = texto.trim();
    if (!cuerpo && !pendiente) return;
    onEnviar({ texto: cuerpo, adjunto: pendiente });
    onTexto("");
    setPendiente(null);
    setError(null);
    campoRef.current?.focus();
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
      setError(err instanceof ErrorDeAdjunto ? err.message : "No se ha podido preparar la foto.");
    } finally {
      setPreparando(false);
    }
  }

  function quitarPendiente() {
    if (pendiente?.previewUrl) URL.revokeObjectURL(pendiente.previewUrl);
    setPendiente(null);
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

  function enviarAudio(audio: AudioGrabado) {
    onEnviar({ texto: "", adjunto: { tipo: "audio", blob: audio.blob, mime: audio.mime, durationS: audio.durationS, previewUrl: null } });
  }

  async function terminarYEnviar() {
    if (terminando.current) return;
    terminando.current = true;
    try {
      const audio = await grabador.terminar();
      if (!audio) {
        toast.error("No se ha grabado nada", { description: "Graba más de un segundo." });
        return;
      }
      enviarAudio(audio);
    } finally {
      terminando.current = false;
    }
  }

  function pedirDescartar() {
    if (grabador.segundos > SEGUNDOS_SIN_PREGUNTAR) setConfirmando(true);
    else grabador.cancelar();
  }

  function descartar() {
    grabador.cancelar();
    setRetenido(null);
    setConfirmando(false);
    requestAnimationFrame(() => campoRef.current?.focus());
  }

  function seguir() {
    setConfirmando(false);
    if (retenido) {
      // Se paró solo en el tope mientras se preguntaba: seguir es mandarlo.
      setRetenido(null);
      toast.info("Audio enviado", { description: "Has llegado al máximo de 5\u00a0minutos." });
      enviarAudio(retenido);
      requestAnimationFrame(() => campoRef.current?.focus());
      return;
    }
    requestAnimationFrame(() => papeleraRef.current?.focus());
  }

  /* ── Pintado ── */

  if (confirmando) {
    return (
      <div
        className={chat.descartar}
        role="group"
        aria-labelledby="descartar-la-grabacion"
        onKeyDown={(e) => {
          if (e.key === "Escape") seguir();
        }}
      >
        <p className={chat.descartarPregunta}>
          <span id="descartar-la-grabacion">¿Descartar la grabación?</span>
          <span className={chat.descartarTiempo}>
            {retenido ? null : <span className={chat.punto} aria-hidden />}
            <span role="timer">{formatearDuracion(retenido ? retenido.durationS : grabador.segundos)}</span>
          </span>
        </p>
        <div className={chat.descartarBotones}>
          {/* El foco cae en lo que no pierde nada. */}
          <button type="button" autoFocus onClick={seguir} className={`pulsable ${chat.descartarBoton}`}>
            Seguir
          </button>
          <button type="button" onClick={descartar} className={`pulsable ${chat.descartarBoton}`} data-peligro>
            Descartar
          </button>
        </div>
      </div>
    );
  }

  if (grabador.grabando) {
    return (
      <div className={chat.grabando} role="group" aria-label="Grabando un audio">
        <button ref={papeleraRef} type="button" onClick={pedirDescartar} aria-label="Descartar la grabación" className={`pulsable ${chat.quitar}`}>
          <Trash2 size={20} aria-hidden />
        </button>
        <div className={chat.grabandoEstado}>
          <span className={chat.punto} aria-hidden />
          <span role="timer">{formatearDuracion(grabador.segundos)}</span>
        </div>
        <button type="button" onClick={() => void terminarYEnviar()} aria-label="Enviar el audio" className={chat.enviar}>
          <span>
            <ArrowUp size={18} strokeWidth={2.6} aria-hidden />
          </span>
        </button>
      </div>
    );
  }

  return (
    <>
      {error ? (
        <p role="alert" className={chat.aviso} data-tono="peligro">
          {error}
        </p>
      ) : null}

      <div className={chat.adjuntos}>
        {pendiente?.tipo === "image" && pendiente.previewUrl ? (
          <div className={chat.pendiente}>
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob:) de la foto elegida */}
            <img src={pendiente.previewUrl} alt="" />
            <div>
              <b>Foto</b>
              <span>Sale con tu mensaje</span>
            </div>
            <button type="button" onClick={quitarPendiente} aria-label="Quitar la foto" className={`pulsable ${chat.quitar}`}>
              <X size={18} aria-hidden />
            </button>
          </div>
        ) : null}
      </div>

      <input ref={archivoRef} type="file" accept="image/*" onChange={(e) => void elegirFoto(e)} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <CampoDeMensaje
        valor={texto}
        onCambio={onTexto}
        onEnviar={enviar}
        puedeEnviar={hayContenido && !preparando}
        placeholder={nombreCorto ? `Mensaje para ${nombreCorto}…` : "Mensaje…"}
        etiqueta={nombreCorto ? `Mensaje para ${nombreCorto}` : "Mensaje para tu entrenador"}
        campoRef={campoRef}
        tour="coach-escribir"
        mas={
          <button type="button" onClick={() => archivoRef.current?.click()} disabled={preparando || pendiente !== null} aria-label="Adjuntar una foto" className={chat.mas}>
            <span>{preparando ? <Loader2 size={20} aria-hidden className="animate-spin" /> : <Plus size={22} aria-hidden />}</span>
          </button>
        }
        enVacio={
          grabador.soportado && !preparando ? (
            <button type="button" onClick={() => void empezarGrabacion()} aria-label="Grabar un audio" className={chat.enviar}>
              <span>
                <Mic size={17} aria-hidden />
              </span>
            </button>
          ) : undefined
        }
      />
    </>
  );
}
