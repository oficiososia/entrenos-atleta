"use client";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FocusEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

import { SIN_DESBORDE, medirDesborde, type Desborde } from "./desborde-horizontal";
import styles from "./desplazable-horizontal.module.css";

/**
 * UNA FILA QUE SE DESLIZA EN HORIZONTAL y dice que sigue (pulido 9-nov-2026).
 * En el móvil no hay barras de scroll (regla global de `app/globals.css`), así
 * que una tira cortada por el borde parecía rota. Esta pieza:
 *
 *  · desvanece el borde por donde HAY más contenido (y solo por ahí), con un
 *    fundido del ancho de lo que queda por ver (hasta 44 px; nada si sobran
 *    menos de 8 px, `desborde-horizontal.ts`);
 *  · pone una flecha a ese lado («Ver … anteriores/siguientes»), que avanza una
 *    página (el 80 % de lo visible) y desaparece al llegar al final;
 *  · encaja cada elemento al soltar (`scroll-snap`, el hijo directo);
 *  · al montar, trae a la vista el elemento elegido (`aria-pressed`,
 *    `aria-current` o `aria-selected`);
 *  · con `prefers-reduced-motion`, salta sin animar.
 *
 * Teclado y lector: los hijos siguen en el orden de tabulación (el navegador
 * desplaza hasta el enfocado); las flechas son botones con nombre y
 * `aria-controls` a la pista. Si una flecha desaparece con el foco encima, el
 * foco pasa a la otra o al primer elemento, nunca al `<body>`.
 *
 * Quien la usa pone los elementos como hijos directos y, si quiere, la forma
 * de la pista (`clasePista`: hueco, relleno). Las reglas, en
 * `docs/marca/GUIA-ESTILO-UI.md`.
 */
export function DesplazableHorizontal({
  etiqueta,
  anteriores,
  siguientes,
  children,
  className,
  clasePista,
  tono = "papel",
}: {
  /** Nombre del grupo para el lector de pantalla («Día», «Rankings»). */
  etiqueta: string;
  /** Nombre de la flecha izquierda: «Ver días anteriores». */
  anteriores: string;
  /** Nombre de la flecha derecha: «Ver días siguientes». */
  siguientes: string;
  children: ReactNode;
  className?: string;
  clasePista?: string;
  /** `cielo`: flechas de vidrio para ir sobre el cielo de «El tiempo». */
  tono?: "papel" | "cielo";
}) {
  const id = useId();
  const pista = useRef<HTMLDivElement>(null);
  const izq = useRef<HTMLButtonElement>(null);
  const der = useRef<HTMLButtonElement>(null);
  const [desborde, setDesborde] = useState<Desborde>(SIN_DESBORDE);
  const { antes, despues } = desborde;

  // El fundido mide lo que queda por ver a cada lado (hasta 44 px) y no hay
  // nada si sobran menos de 8 px: la regla, en `desborde-horizontal.ts`.
  const medir = useCallback(() => {
    const el = pista.current;
    if (!el) return;
    const nuevo = medirDesborde(el.scrollLeft, el.clientWidth, el.scrollWidth);
    setDesborde((viejo) =>
      viejo.fundidoIzq === nuevo.fundidoIzq &&
      viejo.fundidoDer === nuevo.fundidoDer &&
      viejo.antes === nuevo.antes &&
      viejo.despues === nuevo.despues
        ? viejo
        : nuevo,
    );
  }, []);

  useEffect(() => {
    const el = pista.current;
    if (!el) return;
    // Trae a la vista lo elegido sin mover la página en vertical.
    const elegido = el.querySelector<HTMLElement>("[aria-pressed='true'],[aria-current]:not([aria-current='false']),[aria-selected='true']");
    if (elegido) {
      const fuera = elegido.offsetLeft + elegido.offsetWidth - el.clientWidth;
      if (fuera > 0) el.scrollLeft = fuera + 24;
    }
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    for (const hijo of Array.from(el.children)) ro.observe(hijo);
    return () => {
      el.removeEventListener("scroll", medir);
      ro.disconnect();
    };
  }, [medir]);

  // Si la flecha con el foco desaparece, el foco no se pierde. Al esconderse
  // (`hidden`) el navegador ya lo ha soltado en el `<body>`, así que se recuerda
  // qué flecha lo tenía; se olvida solo si el foco se fue a otro sitio.
  const conFoco = useRef<"izq" | "der" | null>(null);
  useEffect(() => {
    const perdido = document.activeElement == null || document.activeElement === document.body;
    if (!perdido) return;
    if (!antes && conFoco.current === "izq") (despues ? der.current : primerEnfocable(pista.current))?.focus();
    if (!despues && conFoco.current === "der") (antes ? izq.current : ultimoEnfocable(pista.current))?.focus();
  }, [antes, despues]);

  const pasar = (sentido: 1 | -1) => {
    const el = pista.current;
    if (!el) return;
    const quieto = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: sentido * Math.max(el.clientWidth * 0.8, 80), behavior: quieto ? "auto" : "smooth" });
  };

  return (
    <div
      className={cn(styles.marco, className)}
      data-antes={antes || undefined}
      data-despues={despues || undefined}
      data-tono={tono}
      style={{ "--fundido-izq": `${desborde.fundidoIzq}px`, "--fundido-der": `${desborde.fundidoDer}px` } as CSSProperties}
    >
      <button
        ref={izq}
        type="button"
        className={cn("pulsable", styles.flecha, styles.izquierda)}
        aria-label={anteriores}
        aria-controls={id}
        hidden={!antes}
        onFocus={() => {
          conFoco.current = "izq";
        }}
        onBlur={(e: FocusEvent) => {
          if (e.relatedTarget) conFoco.current = null;
        }}
        onClick={() => pasar(-1)}
      >
        <ChevronLeft className={styles.flechaIcono} aria-hidden />
      </button>
      <div ref={pista} id={id} role="group" aria-label={etiqueta} className={cn(styles.pista, clasePista)}>
        {children}
      </div>
      <button
        ref={der}
        type="button"
        className={cn("pulsable", styles.flecha, styles.derecha)}
        aria-label={siguientes}
        aria-controls={id}
        hidden={!despues}
        onFocus={() => {
          conFoco.current = "der";
        }}
        onBlur={(e: FocusEvent) => {
          if (e.relatedTarget) conFoco.current = null;
        }}
        onClick={() => pasar(1)}
      >
        <ChevronRight className={styles.flechaIcono} aria-hidden />
      </button>
    </div>
  );
}

const ENFOCABLE = "a[href],button:not([disabled]),[tabindex]:not([tabindex='-1'])";

function primerEnfocable(el: HTMLElement | null): HTMLElement | null {
  return el?.querySelector<HTMLElement>(ENFOCABLE) ?? null;
}

function ultimoEnfocable(el: HTMLElement | null): HTMLElement | null {
  const todos = el?.querySelectorAll<HTMLElement>(ENFOCABLE);
  return todos && todos.length ? todos[todos.length - 1] : null;
}
