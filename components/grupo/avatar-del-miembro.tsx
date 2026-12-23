import type { CSSProperties } from "react";

import { Icon, type NombreIcono } from "@/components/ui/icon";
import { inicialesDe } from "@/lib/grupo-social/en-hoy";
import { deporteDe } from "@/lib/grupo-social/pantalla";

import styles from "./pulso.module.css";

/**
 * El avatar de un compañero en la pestaña Grupo: iniciales sobre un gris
 * neutro (como los Contactos de iOS; la base no comparte fotos) y SOLO el aro
 * y su chapita llevan el color del deporte de lo que hizo. Sin deporte, sin
 * aro. Decorativo: el nombre va siempre al lado o en la etiqueta del botón.
 */

const ICONO: Record<string, NombreIcono> = {
  natacion: "natacion",
  ciclismo: "ciclismo",
  carrera: "carrera",
  gimnasio: "fuerza",
};

export function AvatarDelMiembro({
  nombre,
  deporte,
  tam = 40,
  sobre = "fondo",
  apagado = false,
  conInsignia = true,
}: {
  nombre: string;
  deporte: string | null;
  tam?: number;
  /** Sobre qué va (el aro se separa del avatar con ese color). */
  sobre?: "fondo" | "tarjeta";
  apagado?: boolean;
  conInsignia?: boolean;
}) {
  const color = deporteDe(deporte)?.color ?? (deporte === "gimnasio" ? "#5b6b69" : null);
  const icono = deporte ? ICONO[deporte] : undefined;
  return (
    <span
      className={styles.avatar}
      data-sobre={sobre}
      data-apagado={apagado}
      style={{ "--tam": `${tam}px`, ...(color ? { "--aro-color": color } : {}) } as CSSProperties}
      aria-hidden
    >
      {inicialesDe(nombre)}
      {conInsignia && color && icono ? (
        <span className={styles.insigniaDeporte}>
          <Icon name={icono} size={20} strokeWidth={2.25} />
        </span>
      ) : null}
    </span>
  );
}
