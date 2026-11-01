"use client";

/**
 * use-grabador-audio.ts — grabar un audio con `MediaRecorder` para el chat.
 *
 * El formato lo elige `elegirMimeDeGrabacion` (MP4/AAC si el navegador lo sabe:
 * lo reproduce cualquier Safari; si no, WebM/Opus). Tope de 5 min: al llegar,
 * se avisa a `onLimite` UNA vez (el compositor entonces termina y envía).
 *
 * Una grabación a la vez. `terminar()` devuelve el audio (o `null` si fue
 * demasiado corto para ser a propósito), `cancelar()` lo tira. Los pistas del
 * micrófono se sueltan SIEMPRE al acabar, al cancelar y al desmontar: si no, el
 * navegador sigue enseñando el punto rojo de «micrófono en uso».
 */

import * as React from "react";

import {
  MAX_SEGUNDOS_AUDIO,
  elegirMimeDeGrabacion,
  mimeBase,
} from "@/lib/athlete/chat-adjuntos";

export interface AudioGrabado {
  blob: Blob;
  mime: string;
  durationS: number;
}

/** Menos de esto no es un audio a propósito, es un toque por error. */
const MIN_SEGUNDOS = 1;

export type ResultadoEmpezar = "ok" | "permiso-denegado" | "no-disponible";

const sinSuscripcion = () => () => {};
const leerSoportado = () =>
  typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

export function useGrabadorAudio({ onLimite }: { onLimite: () => void }) {
  const soportado = React.useSyncExternalStore(sinSuscripcion, leerSoportado, () => false);
  const [grabando, setGrabando] = React.useState(false);
  const [segundos, setSegundos] = React.useState(0);

  const recRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const trozosRef = React.useRef<Blob[]>([]);
  const inicioRef = React.useRef(0);
  const timerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const limiteAvisadoRef = React.useRef(false);
  const onLimiteRef = React.useRef(onLimite);
  React.useEffect(() => {
    onLimiteRef.current = onLimite;
  }, [onLimite]);

  const soltar = React.useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recRef.current = null;
    trozosRef.current = [];
    setGrabando(false);
    setSegundos(0);
  }, []);

  const empezar = React.useCallback(async (): Promise<ResultadoEmpezar> => {
    if (recRef.current) return "ok";
    if (!leerSoportado()) return "no-disponible";

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const nombre = e instanceof DOMException ? e.name : "";
      return nombre === "NotAllowedError" || nombre === "SecurityError"
        ? "permiso-denegado"
        : "no-disponible";
    }

    try {
      const mime = elegirMimeDeGrabacion((m) => MediaRecorder.isTypeSupported(m));
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      trozosRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) trozosRef.current.push(e.data);
      };
      rec.start();

      streamRef.current = stream;
      recRef.current = rec;
      inicioRef.current = Date.now();
      limiteAvisadoRef.current = false;
      timerRef.current = setInterval(() => {
        const s = (Date.now() - inicioRef.current) / 1000;
        setSegundos(Math.min(Math.floor(s), MAX_SEGUNDOS_AUDIO));
        if (s >= MAX_SEGUNDOS_AUDIO && !limiteAvisadoRef.current) {
          limiteAvisadoRef.current = true;
          onLimiteRef.current();
        }
      }, 250);
      setSegundos(0);
      setGrabando(true);
      return "ok";
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      return "no-disponible";
    }
  }, []);

  const terminar = React.useCallback((): Promise<AudioGrabado | null> => {
    const rec = recRef.current;
    if (!rec || rec.state === "inactive") {
      soltar();
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      rec.onstop = () => {
        const durationS = Math.min(
          MAX_SEGUNDOS_AUDIO,
          Math.round((Date.now() - inicioRef.current) / 1000),
        );
        const mime = mimeBase(rec.mimeType || trozosRef.current[0]?.type || "");
        const blob = new Blob(trozosRef.current, { type: mime });
        soltar();
        resolve(blob.size > 0 && durationS >= MIN_SEGUNDOS ? { blob, mime, durationS } : null);
      };
      rec.stop();
    });
  }, [soltar]);

  const cancelar = React.useCallback(() => {
    const rec = recRef.current;
    if (rec) {
      rec.ondataavailable = null;
      rec.onstop = null;
      if (rec.state !== "inactive") rec.stop();
    }
    soltar();
  }, [soltar]);

  // Al desmontar (salir de la pestaña grabando) se suelta el micrófono.
  React.useEffect(() => cancelar, [cancelar]);

  return { soportado, grabando, segundos, empezar, terminar, cancelar };
}
