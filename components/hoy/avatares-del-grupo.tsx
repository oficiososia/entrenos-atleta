import type { CSSProperties } from "react";

import { deporteDe } from "@/lib/grupo-social/pantalla";
import { inicialesDe } from "@/lib/grupo-social/en-hoy";
import { cn } from "@/lib/utils";

import styles from "./hoy.module.css";

/**
 * El avatar de un compañero del grupo fuera de `/grupo` («Tu grupo» en Hoy y
 * «El grupo hoy» en el detalle del día): sus iniciales sobre el papel y un
 * aro en el color de la disciplina de lo que hizo (gris si no tiene). La base
 * no comparte fotos ni colores propios del atleta: no se inventan.
 */
export function AvatarDelGrupo({ nombre, deporte }: { nombre: string; deporte: string | null }) {
  const color = deporteDe(deporte)?.color ?? null;
  return (
    <span
      className={styles.grupoAvatar}
      style={color ? ({ "--aro": color } as CSSProperties) : undefined}
      aria-hidden
    >
      {inicialesDe(nombre)}
    </span>
  );
}

/** Varios, solapados; como mucho `max` (el resto ya lo dice la frase). */
export function AvataresApilados({
  personas,
  max = 4,
  className,
}: {
  personas: readonly { athleteId: string; nombre: string; deporte: string | null }[];
  max?: number;
  className?: string;
}) {
  return (
    <span className={cn(styles.grupoApilados, className)} aria-hidden>
      {personas.slice(0, max).map((p) => (
        <AvatarDelGrupo key={p.athleteId} nombre={p.nombre} deporte={p.deporte} />
      ))}
    </span>
  );
}
