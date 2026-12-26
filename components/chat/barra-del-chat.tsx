"use client";

/**
 * La barra de vidrio de una conversación: «volver» a la izquierda y, en el
 * centro, con quién se habla (su avatar y, debajo, el nombre), como en
 * Mensajes del iPhone. El centro solo es un botón si abre algo que existe.
 */

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";

import styles from "./chat.module.css";

export function inicialesDe(nombre: string | null | undefined): string {
  return (nombre ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => [...p][0]?.toUpperCase() ?? "")
    .join("");
}

/** Un avatar de iniciales. Sin nombre legible, el icono del entrenador. */
export function Avatar({ nombre, quien = "persona", lado }: { nombre?: string | null; quien?: "persona" | "entrenador" | "grupo"; lado?: number }) {
  const iniciales = inicialesDe(nombre);
  return (
    <span className={styles.avatar} data-quien={quien} aria-hidden style={lado ? ({ "--lado": `${lado}px` } as React.CSSProperties) : undefined}>
      {iniciales || <Icon name={quien === "grupo" ? "grupo" : "coach"} size={Math.round((lado ?? 40) * 0.5)} />}
    </span>
  );
}

/** Hasta tres caras solapadas (el grupo). Con menos de dos, un solo avatar. */
export function PilaDeAvatares({ caras, nombreDelGrupo }: { caras: { nombre: string; entrenador?: boolean }[]; nombreDelGrupo: string }) {
  if (caras.length < 2) return <Avatar nombre={nombreDelGrupo} quien="grupo" />;
  return (
    <span className={styles.pila} aria-hidden>
      {caras.slice(0, 3).map((c, i) => (
        <Avatar key={`${c.nombre}-${i}`} nombre={c.nombre} quien={c.entrenador ? "entrenador" : "persona"} />
      ))}
    </span>
  );
}

export interface BarraDelChatProps {
  volver: { href: string; etiqueta: string };
  avatar: React.ReactNode;
  /** Lo que se lee bajo el avatar. */
  nombre: string;
  /** El título de la pantalla para el lector (si dice más que `nombre`). */
  titulo?: string;
  /** Si el centro abre algo: qué hace y cómo se anuncia. */
  alTocar?: () => void;
  etiquetaDelBoton?: string;
  /** A la derecha (un botón de 44). */
  fin?: React.ReactNode;
}

export function BarraDelChat({ volver, avatar, nombre, titulo, alTocar, etiquetaDelBoton, fin }: BarraDelChatProps) {
  return (
    <header className={`${styles.vidrio} ${styles.barra}`}>
      <Link href={volver.href} transitionTypes={VOLVER} className={`pulsable ${styles.volver}`} aria-label={`Volver a ${volver.etiqueta}`}>
        <ChevronLeft size={26} strokeWidth={2.2} aria-hidden />
        <span>{volver.etiqueta}</span>
      </Link>

      {alTocar ? (
        <>
          <h1 className="sr-only">{titulo ?? nombre}</h1>
          <button type="button" className={`pulsable ${styles.quien}`} onClick={alTocar} aria-label={etiquetaDelBoton}>
            {avatar}
            <span className={styles.nombre}>
              <span>{nombre}</span>
              <ChevronRight size={12} aria-hidden />
            </span>
          </button>
        </>
      ) : (
        <div className={styles.quien}>
          {avatar}
          <h1 className={styles.nombre}>
            <span>{nombre}</span>
            {titulo && titulo !== nombre ? <span className="sr-only">. {titulo}</span> : null}
          </h1>
        </div>
      )}

      <div className={styles.barraFin}>{fin}</div>
    </header>
  );
}
