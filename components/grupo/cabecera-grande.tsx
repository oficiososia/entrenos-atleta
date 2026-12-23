"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";

import { useAbrirAjustesDelGrupo } from "@/components/grupo-social/ajustes-del-grupo";
import { Icon } from "@/components/ui/icon";

import styles from "./pulso.module.css";

/**
 * EL TÍTULO GRANDE de la pestaña Grupo, con el patrón de cabecera de todas las
 * pantallas (23-dic): «Grupo» a 34 px, el nombre del grupo DEBAJO en gris y, a
 * la derecha, acciones de solo icono sin relleno (diana de 44), como la
 * campana de Hoy: el chat del grupo (con sus no leídos) y «Qué compartes».
 * Hasta que exista la cabecera compartida (`hoy-nuevo` la está sacando), esta
 * copia la forma de Hoy. Al bajar, cuando el título sale de la vista,
 * aparece arriba una barra compacta con «Grupo» sobre un velo con blur (capa
 * flotante: el único sitio con blur de la pestaña). Debajo, el segmentado
 * Grupo · Chat · Entrenador (`selector`).
 */
export function CabeceraGrande({
  nombre,
  noLeidos = 0,
  selector,
  conBotones = true,
}: {
  nombre?: ReactNode;
  noLeidos?: number;
  selector?: ReactNode;
  /** Sin botones en la carga (aún no se sabe si tiene grupo). */
  conBotones?: boolean;
}) {
  const cabecera = useRef<HTMLElement>(null);
  const [compacta, setCompacta] = useState(false);
  const abrirAjustes = useAbrirAjustesDelGrupo();

  useEffect(() => {
    // Toda la cabecera (título y subtítulo): con el subtítulo debajo, el título
    // solo ya cae en la franja de 44 de arriba y la barra salía sin bajar.
    const el = cabecera.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setCompacta(!e!.isIntersecting), { rootMargin: "-44px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div className={styles.barraCompacta} data-visible={compacta} aria-hidden>
        Grupo
      </div>
      <header ref={cabecera} className={styles.cabecera}>
        <div className="min-w-0">
          <h1 className={styles.tituloGrande}>
            Grupo
          </h1>
          {nombre ? <p className={styles.subtitulo}>{nombre}</p> : null}
        </div>
        {conBotones ? (
          <div className={styles.botonesCabecera}>
            <Link
              href="/grupo/chat"
              className={`pulsable ${styles.botonIcono}`}
              aria-label={noLeidos > 0 ? `Chat del grupo, ${noLeidos} sin leer` : "Chat del grupo"}
            >
              <Icon name="coach" size={22} />
              {noLeidos > 0 ? <span className={styles.noLeidos}>{noLeidos > 99 ? "99+" : noLeidos}</span> : null}
            </Link>
            <button type="button" className={`pulsable ${styles.botonIcono}`} onClick={abrirAjustes} aria-label="Qué compartes con tu grupo">
              <Icon name="ajustes" size={22} />
            </button>
          </div>
        ) : null}
      </header>
      {selector ? <div className={styles.selector}>{selector}</div> : null}
    </>
  );
}
