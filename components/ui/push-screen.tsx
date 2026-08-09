"use client";

import { useEffect, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

import { cn } from "@/lib/utils";

import styles from "./shell.module.css";

/**
 * PushScreen — pantalla apilada sobre el shell, con botón «atrás» (patrón
 * push/pop de iOS). Se usa para Ajustes, Zonas, el día del calendario y el
 * detalle de un entreno.
 *
 * Dos cosas que el prototipo no hace y aquí sí:
 *  · El botón «atrás» mide 44px de área (en el prototipo, 40). Es el control
 *    más pulsado de toda la app y aparece cuatro veces.
 *  · Escape cierra. Una pantalla apilada que solo se puede cerrar con el dedo
 *    deja tirado a quien navega con teclado.
 */
export function PushScreen({
  backLabel,
  title,
  onBack,
  children,
  className,
}: {
  /** Adónde vuelves. El prototipo pone el nombre de la pantalla anterior. */
  backLabel: string;
  title?: string;
  onBack: () => void;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onBack();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onBack]);

  return (
    <section className={cn(styles.push, className)} aria-label={title ?? backLabel}>
      <div className={styles.pushHeader}>
        <button type="button" onClick={onBack} className={styles.back}>
          <ChevronLeft className="size-[18px]" aria-hidden strokeWidth={2.2} />
          {backLabel}
        </button>
        {title ? <span className={styles.pushTitle}>{title}</span> : null}
      </div>
      <div className={styles.pushBody}>{children}</div>
    </section>
  );
}
