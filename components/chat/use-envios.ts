"use client";

/**
 * La bandeja de salida de una conversación (`lib/chat/envios.ts`) con su
 * efecto: llamar a `enviar` y contar lo que pasó. No reenvía sola, ni al volver
 * la conexión: «Reintentar» es de quien escribe.
 */

import * as React from "react";

import { SIN_CONEXION, reducirEnvios, type AccionDeEnvio, type Envio } from "@/lib/chat/envios";

export type ResultadoDeEnviar = { ok: true; id: string } | { ok: false; error: string };

let contador = 0;
function nuevaClave(): string {
  contador += 1;
  const azar = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `local-${contador}-${azar}`;
}

export function useEnvios<C>(enviar: (contenido: C, clave: string) => Promise<ResultadoDeEnviar>, alFallar?: () => void) {
  const [envios, despachar] = React.useReducer(
    (estado: Envio<C>[], accion: AccionDeEnvio<C>) => reducirEnvios(estado, accion),
    [] as Envio<C>[],
  );
  const enviarRef = React.useRef(enviar);
  const alFallarRef = React.useRef(alFallar);
  React.useEffect(() => {
    enviarRef.current = enviar;
    alFallarRef.current = alFallar;
  }, [enviar, alFallar]);

  const intentar = React.useCallback(async (clave: string, contenido: C) => {
    // Sin conexión no se llama a nada: falla a la vista, con su «Reintentar».
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      despachar({ tipo: "fallo", clave, error: SIN_CONEXION });
      alFallarRef.current?.();
      return;
    }
    let r: ResultadoDeEnviar;
    try {
      r = await enviarRef.current(contenido, clave);
    } catch {
      r = { ok: false, error: "No se ha podido enviar." };
    }
    despachar(r.ok ? { tipo: "enviado", clave, id: r.id } : { tipo: "fallo", clave, error: r.error });
    if (!r.ok) alFallarRef.current?.();
  }, []);

  const encolar = React.useCallback(
    (contenido: C): string => {
      const clave = nuevaClave();
      despachar({ tipo: "encolar", clave, contenido, creadoEn: new Date().toISOString() });
      void intentar(clave, contenido);
      return clave;
    },
    [intentar],
  );

  const reintentar = React.useCallback(
    (envio: Envio<C>) => {
      if (envio.estado !== "fallo") return;
      despachar({ tipo: "reintentar", clave: envio.clave });
      void intentar(envio.clave, envio.contenido);
    },
    [intentar],
  );

  const descartar = React.useCallback((clave: string) => despachar({ tipo: "descartar", clave }), []);

  return { envios, encolar, reintentar, descartar };
}

/* ── ¿Hay conexión? ─────────────────────────────────────────────────────── */

function suscribir(avisar: () => void): () => void {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

/** `false` solo cuando el navegador dice que no hay red. En el servidor, `true`. */
export function useConexion(): boolean {
  return React.useSyncExternalStore(
    suscribir,
    () => navigator.onLine !== false,
    () => true,
  );
}
