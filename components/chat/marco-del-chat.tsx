"use client";

/**
 * EL MARCO de una conversación: la barra de vidrio arriba, el hilo que ocupa
 * toda la pantalla y pasa por debajo, y el campo de escribir abajo. Lo usan el
 * chat del entrenador y el del grupo; aquí vive lo que es de los dos:
 *
 *   · abre con el último mensaje a la vista y sin salto (`column-reverse`);
 *   · si llega un mensaje y estás abajo, sigues abajo; si estás leyendo más
 *     arriba, NO se mueve nada y sale «Mensajes nuevos»;
 *   · el campo sube con el teclado (iPhone: `visualViewport`; Android ya
 *     encoge la página) y el último mensaje nunca queda tapado;
 *   · sin conexión se dice UNA vez, encima del campo;
 *   · el lector de pantalla oye los mensajes que llegan, sin prisa (`polite`),
 *     por una región aparte: cargar antiguos o mandar uno no se anuncia.
 */

import * as React from "react";
import { ArrowDown, WifiOff } from "lucide-react";

import { llegaElAviso } from "./entrada";
import { useConexion } from "./use-envios";
import styles from "./chat.module.css";

export interface MarcoDelChatProps {
  /** La barra de arriba (`<BarraDelChat>`). */
  barra: React.ReactNode;
  /** Lo que flota debajo de la barra: lo fijado, el aviso de los avisos. */
  flotante?: React.ReactNode;
  /** Cómo se llama el hilo para el lector de pantalla. */
  etiqueta: string;
  /** Las filas del hilo (o el estado vacío). */
  children: React.ReactNode;
  /** El campo de escribir (o el aviso de solo lectura). */
  pie: React.ReactNode;
  /** La clave del último mensaje: cambia cuando entra uno por abajo. */
  ultimo: string | null;
  /** Ese último lo acabo de mandar yo: se baja siempre. */
  ultimoEsMio: boolean;
  /** Lo que oye el lector cuando llega un mensaje de otra persona. */
  anuncio: string;
}

export function MarcoDelChat({ barra, flotante, etiqueta, children, pie, ultimo, ultimoEsMio, anuncio }: MarcoDelChatProps) {
  const pantallaRef = React.useRef<HTMLDivElement>(null);
  const hiloRef = React.useRef<HTMLDivElement>(null);
  const finRef = React.useRef<HTMLDivElement>(null);
  const cabezaRef = React.useRef<HTMLDivElement>(null);
  const pieRef = React.useRef<HTMLDivElement>(null);
  const enElFinal = React.useRef(true);
  const alturaPrevia = React.useRef(0);
  const ultimoPrevio = React.useRef(ultimo);
  const [hayNuevos, setHayNuevos] = React.useState(false);
  const conectado = useConexion();

  /* ¿Se ve el final del hilo? Un centinela, sin oír el scroll. */
  React.useEffect(() => {
    const raiz = hiloRef.current;
    const fin = finRef.current;
    if (!raiz || !fin || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        enElFinal.current = e.isIntersecting;
        if (e.isIntersecting) setHayNuevos(false);
      },
      { root: raiz, threshold: 0 },
    );
    io.observe(fin);
    return () => io.disconnect();
  }, []);

  /* Entra un mensaje por abajo. */
  React.useLayoutEffect(() => {
    const el = hiloRef.current;
    if (!el || ultimoPrevio.current === ultimo) return;
    const habia = ultimoPrevio.current !== null;
    ultimoPrevio.current = ultimo;
    if (!habia || ultimo === null) return;
    if (ultimoEsMio || enElFinal.current) {
      el.scrollTop = 0; // el origen del scroll es el final
      return;
    }
    // Leyendo más arriba: lo que crece por abajo no empuja lo que se lee.
    const crece = el.scrollHeight - alturaPrevia.current;
    if (crece > 0) el.scrollTop -= crece;
    setHayNuevos(true);
  }, [ultimo, ultimoEsMio]);

  React.useLayoutEffect(() => {
    if (hiloRef.current) alturaPrevia.current = hiloRef.current.scrollHeight;
  });

  /* La barra y el campo miden lo que midan: el hilo les deja ese sitio. */
  React.useEffect(() => {
    const pantalla = pantallaRef.current;
    if (!pantalla || typeof ResizeObserver === "undefined") return;
    const medir = () => {
      const cabeza = cabezaRef.current?.offsetHeight;
      const abajo = pieRef.current?.offsetHeight;
      if (cabeza) pantalla.style.setProperty("--alto-cabeza", `${cabeza}px`);
      if (abajo) pantalla.style.setProperty("--alto-pie", `${abajo}px`);
    };
    const ro = new ResizeObserver(medir);
    if (cabezaRef.current) ro.observe(cabezaRef.current);
    if (pieRef.current) ro.observe(pieRef.current);
    medir();
    return () => ro.disconnect();
  }, []);

  /* El teclado del iPhone no encoge la página: se encoge la pantalla a mano. */
  React.useEffect(() => {
    const pantalla = pantallaRef.current;
    const vv = window.visualViewport;
    if (!pantalla || !vv) return;
    const ajustar = () => {
      const teclado = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      const arriba = teclado > 60 ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      pantalla.style.setProperty("--teclado", teclado > 60 ? `${teclado}px` : "0px");
      pantalla.style.setProperty("--vv-arriba", `${arriba}px`);
      if (teclado > 60) pantalla.setAttribute("data-teclado", "");
      else pantalla.removeAttribute("data-teclado");
    };
    vv.addEventListener("resize", ajustar);
    vv.addEventListener("scroll", ajustar);
    ajustar();
    return () => {
      vv.removeEventListener("resize", ajustar);
      vv.removeEventListener("scroll", ajustar);
    };
  }, []);

  function bajar() {
    const el = hiloRef.current;
    if (!el) return;
    const suave = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: 0, behavior: suave ? "smooth" : "auto" });
    setHayNuevos(false);
  }

  return (
    <div ref={pantallaRef} className={styles.pantalla} data-chat>
      <div className={styles.marco}>
        <div ref={cabezaRef} className={styles.cabeza} data-pieza="barra">
          {barra}
          <div className={styles.flotante}>{flotante}</div>
        </div>

        {/* `tabIndex`: un hilo que se desplaza tiene que poder recorrerse con el teclado. */}
        <div ref={hiloRef} className={styles.hilo} role="log" aria-live="off" aria-label={etiqueta} tabIndex={0}>
          <div className={styles.hiloDentro}>
            <div className={styles.tope} aria-hidden />
            {children}
            <div ref={finRef} className={styles.fin} aria-hidden />
          </div>
        </div>

        {hayNuevos ? (
          <div className={styles.chipCaja}>
            <button ref={llegaElAviso} type="button" className={`pulsable ${styles.vidrio} ${styles.chip}`} data-pieza="aviso" onClick={bajar}>
              Mensajes nuevos
              <ArrowDown size={16} aria-hidden />
            </button>
          </div>
        ) : null}

        <div ref={pieRef} className={`${styles.vidrio} ${styles.pie}`} data-pieza="campo">
          <div className={styles.pieDentro}>
            {!conectado ? (
              <p className={styles.aviso} role="status">
                <WifiOff size={16} aria-hidden />
                Sin conexión. Lo que envíes habrá que reintentarlo.
              </p>
            ) : null}
            {pie}
          </div>
        </div>

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {anuncio}
        </div>
      </div>
    </div>
  );
}
