"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";

import { useAbrirAjustesDelGrupo } from "@/components/grupo-social/ajustes-del-grupo";
import { Icon } from "@/components/ui/icon";

import styles from "./pulso.module.css";

/**
 * EL TÍTULO GRANDE de la pestaña Grupo, como en iOS: «Grupo» a 34 px con el
 * nombre del grupo encima y, a la derecha, el chat del grupo (con sus no
 * leídos) y «Qué compartes». Al bajar, cuando el título sale de la vista,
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
  const titulo = useRef<HTMLHeadingElement>(null);
  const [compacta, setCompacta] = useState(false);
  const abrirAjustes = useAbrirAjustesDelGrupo();

  useEffect(() => {
    const el = titulo.current;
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
      <header className={styles.cabecera}>
        <div className="min-w-0">
          {nombre ? <p className={styles.antetitulo}>{nombre}</p> : null}
          <h1 ref={titulo} className={styles.tituloGrande}>
            Grupo
          </h1>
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
