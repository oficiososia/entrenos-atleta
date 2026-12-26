"use client";

/**
 * La bandeja de salida de una conversación (`lib/chat/envios.ts`) con su
 * efecto: llamar a `enviar` y contar lo que pasó. No reenvía sola, ni al volver
 * la conexión: «Reintentar» es de quien escribe.
 *
 * LA BANDEJA Y EL BORRADOR SON DE LA CONVERSACIÓN, NO DE LA PANTALLA. Viven en
 * un almacén de este módulo, uno por conversación, que sigue ahí al salir y
 * volver a entrar durante la visita: lo escrito y sin enviar no se pierde, y
 * un envío que falló sigue con su «Reintentar» (también si falló cuando ya se
 * había salido de la pantalla). El texto (borrador y fallidos de solo texto)
 * se copia además a `sessionStorage` (`lib/chat/guardado.ts`) para aguantar
 * una recarga; una foto o un audio que no salieron viven solo en memoria.
 * Nada pasa de la pestaña: al cerrarla no queda nada, y al servidor no va.
 *
 * En el servidor (y al hidratar) la bandeja está vacía y el borrador es el
 * inicial: lo guardado entra justo después, sin desajuste con el HTML.
 */

import * as React from "react";

import { SIN_CONEXION, reducirEnvios, type AccionDeEnvio, type Envio } from "@/lib/chat/envios";
import { claveDeGuardado, enviosDe, fallidosDe, revivir, serializar, type FallidoGuardado } from "@/lib/chat/guardado";

export type ResultadoDeEnviar = { ok: true; id: string } | { ok: false; error: string };

/* ── El almacén de cada conversación ────────────────────────────────────── */

interface Almacen {
  borrador: string;
  envios: Envio<unknown>[];
  /** Fallidos leídos de `sessionStorage` que aún no ha recogido su chat. */
  crudos: FallidoGuardado[];
  /** Cómo saber si un envío es solo texto (lo pone el chat al montar). */
  textoDe: ((contenido: unknown) => string | null) | null;
  oyentes: Set<() => void>;
}

const ALMACENES = new Map<string, Almacen>();
const SIN_ENVIOS: Envio<unknown>[] = [];

function abrir(conversacion: string): Almacen {
  let a = ALMACENES.get(conversacion);
  if (a) return a;
  let crudo: string | null = null;
  try {
    crudo = window.sessionStorage.getItem(claveDeGuardado(conversacion));
  } catch {
    // Sin almacenamiento (modo privado estricto): solo memoria.
  }
  const guardado = revivir(crudo);
  a = { borrador: guardado.borrador, envios: [], crudos: guardado.fallidos, textoDe: null, oyentes: new Set() };
  ALMACENES.set(conversacion, a);
  return a;
}

function recordar(conversacion: string, a: Almacen) {
  const fallidos = [...a.crudos, ...(a.textoDe ? fallidosDe(a.envios, a.textoDe) : [])];
  try {
    const texto = serializar({ borrador: a.borrador, fallidos });
    if (texto === null) window.sessionStorage.removeItem(claveDeGuardado(conversacion));
    else window.sessionStorage.setItem(claveDeGuardado(conversacion), texto);
  } catch {
    // Lleno o prohibido: se queda en memoria, que es lo que manda.
  }
}

function cambiar(conversacion: string, hacer: (a: Almacen) => void) {
  const a = abrir(conversacion);
  hacer(a);
  recordar(conversacion, a);
  for (const avisar of a.oyentes) avisar();
}

function despachar<C>(conversacion: string, accion: AccionDeEnvio<C>) {
  cambiar(conversacion, (a) => {
    a.envios = reducirEnvios(a.envios as Envio<C>[], accion) as Envio<unknown>[];
  });
}

function suscribirA(conversacion: string, avisar: () => void): () => void {
  const a = abrir(conversacion);
  a.oyentes.add(avisar);
  return () => {
    a.oyentes.delete(avisar);
  };
}

let contador = 0;
function nuevaClave(): string {
  contador += 1;
  const azar = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `local-${contador}-${azar}`;
}

/* ── La bandeja de salida ───────────────────────────────────────────────── */

export interface OpcionesDeEnvios<C> {
  /** De quién es la bandeja: `coach:<atleta>`, `grupo:<grupo>:<atleta>`. */
  conversacion: string;
  /** El texto de un envío que es SOLO texto; `null` si lleva algo más (no se escribe en `sessionStorage`). */
  textoDe: (contenido: C) => string | null;
  /** El contenido de un envío de solo texto recuperado tras una recarga. */
  deTexto: (texto: string) => C;
  /** Un envío acaba de fallar (para decírselo al lector de pantalla). */
  alFallar?: () => void;
}

export function useEnvios<C>(enviar: (contenido: C, clave: string) => Promise<ResultadoDeEnviar>, { conversacion, textoDe, deTexto, alFallar }: OpcionesDeEnvios<C>) {
  const leer = React.useCallback((): Envio<C>[] => {
    const a = abrir(conversacion);
    a.textoDe = textoDe as (contenido: unknown) => string | null;
    if (a.crudos.length > 0) {
      // Lo que había en `sessionStorage` entra una vez, como fallido.
      const claves = new Set(a.envios.map((e) => e.clave));
      a.envios = [...enviosDe(a.crudos, deTexto).filter((e) => !claves.has(e.clave)), ...a.envios];
      a.crudos = [];
    }
    return a.envios as Envio<C>[];
  }, [conversacion, textoDe, deTexto]);
  const suscribir = React.useCallback((avisar: () => void) => suscribirA(conversacion, avisar), [conversacion]);
  const envios = React.useSyncExternalStore(suscribir, leer, () => SIN_ENVIOS as Envio<C>[]);

  // Los que ya estaban al entrar (de antes de salir, o de una recarga): no
  // «acaban de salir», así que no repiten su entrada.
  const [previos] = React.useState(() => new Set(typeof window === "undefined" ? [] : leer().map((e) => e.clave)));
  const esNuevo = React.useCallback((clave: string) => !previos.has(clave), [previos]);

  const enviarRef = React.useRef(enviar);
  const alFallarRef = React.useRef(alFallar);
  React.useEffect(() => {
    enviarRef.current = enviar;
    alFallarRef.current = alFallar;
  }, [enviar, alFallar]);

  const intentar = React.useCallback(
    async (clave: string, contenido: C) => {
      // Sin conexión no se llama a nada: falla a la vista, con su «Reintentar».
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        despachar<C>(conversacion, { tipo: "fallo", clave, error: SIN_CONEXION });
        alFallarRef.current?.();
        return;
      }
      let r: ResultadoDeEnviar;
      try {
        r = await enviarRef.current(contenido, clave);
      } catch {
        r = { ok: false, error: "No se ha podido enviar." };
      }
      // Si mientras tanto se salió de la conversación, el resultado queda en
      // el almacén: al volver, la burbuja dice lo que pasó.
      despachar<C>(conversacion, r.ok ? { tipo: "enviado", clave, id: r.id } : { tipo: "fallo", clave, error: r.error });
      if (!r.ok) alFallarRef.current?.();
    },
    [conversacion],
  );

  const encolar = React.useCallback(
    (contenido: C): string => {
      const clave = nuevaClave();
      despachar<C>(conversacion, { tipo: "encolar", clave, contenido, creadoEn: new Date().toISOString() });
      void intentar(clave, contenido);
      return clave;
    },
    [conversacion, intentar],
  );

  const reintentar = React.useCallback(
    (envio: Envio<C>) => {
      if (envio.estado !== "fallo") return;
      despachar<C>(conversacion, { tipo: "reintentar", clave: envio.clave });
      void intentar(envio.clave, envio.contenido);
    },
    [conversacion, intentar],
  );

  const descartar = React.useCallback((clave: string) => despachar<C>(conversacion, { tipo: "descartar", clave }), [conversacion]);

  /**
   * Suelta de la bandeja los enviados cuyo mensaje de verdad ya está en el
   * hilo (`ids`). Se llama al abrir la conversación: lo que se mandó en una
   * visita anterior a la pantalla ya viene del servidor, y su copia local (con
   * su foto o su audio) no hace falta.
   */
  const soltarEntregados = React.useCallback(
    (ids: ReadonlySet<string>) => {
      if (!abrir(conversacion).envios.some((e) => e.estado === "enviado" && e.idServidor !== null && ids.has(e.idServidor))) return;
      cambiar(conversacion, (a) => {
        a.envios = a.envios.filter((e) => !(e.estado === "enviado" && e.idServidor !== null && ids.has(e.idServidor)));
      });
    },
    [conversacion],
  );

  return { envios, encolar, reintentar, descartar, esNuevo, soltarEntregados };
}

/* ── El borrador ────────────────────────────────────────────────────────── */

/**
 * Lo escrito y sin enviar en una conversación. Sobrevive a salir y volver
 * durante la visita; se vacía al enviar (quien envía hace `poner("")`).
 * `inicial` es con lo que arranca el campo si no hay nada escrito (el «Me
 * duele » que trae Hoy): un borrador que ya existía no se pisa.
 */
export function useBorrador(conversacion: string, inicial = ""): [string, (texto: string) => void] {
  const suscribir = React.useCallback((avisar: () => void) => suscribirA(conversacion, avisar), [conversacion]);
  const texto = React.useSyncExternalStore(
    suscribir,
    () => abrir(conversacion).borrador,
    () => inicial,
  );
  const poner = React.useCallback(
    (nuevo: string) => {
      if (abrir(conversacion).borrador === nuevo) return;
      cambiar(conversacion, (a) => {
        a.borrador = nuevo;
      });
    },
    [conversacion],
  );
  React.useLayoutEffect(() => {
    if (inicial && abrir(conversacion).borrador === "") poner(inicial);
  }, [conversacion, inicial, poner]);
  return [texto, poner];
}

/** Solo para los tests: olvida lo que hay en memoria. */
export function olvidarConversaciones() {
  ALMACENES.clear();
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
