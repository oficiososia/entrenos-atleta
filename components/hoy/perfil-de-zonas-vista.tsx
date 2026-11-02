import type { WorkoutStructure } from "@/lib/workouts/structure";
import { cn } from "@/lib/utils";

import { barrasDelPerfil } from "./perfil-de-zonas";
import styles from "./hoy.module.css";

/**
 * El perfil de zonas de la tarjeta de sesión: barras flex (no un SVG estirado),
 * que crecen al llegar una detrás de otra (`--k`, Amanecer),
 * así que a cualquier ancho cada barra conserva su proporción y sus 2 px de
 * separación. Qué barras y con qué alto, en `perfil-de-zonas.ts`.
 *
 * Decorativo para el lector de pantalla: la sesión ya se lee entera en el
 * título, la meta y los bloques; aquí va un resumen en `aria-label`.
 */
export function PerfilDeZonas({
  structure,
  className,
}: {
  structure: WorkoutStructure | null | undefined;
  className?: string;
}) {
  const barras = barrasDelPerfil(structure);
  if (barras.length === 0) return null;

  const zonas = [...new Set(barras.flatMap((b) => (b.zona == null ? [] : [`Z${b.zona}`])))];

  return (
    <div
      className={cn(styles.perfil, className)}
      role="img"
      aria-label={`Perfil de la sesión: ${zonas.join(", ")}`}
    >
      {barras.map((b, i) => (
        <span
          key={i}
          className={styles.perfilBarra}
          style={{ flexGrow: b.peso, height: `${Math.round(b.alto * 100)}%`, background: b.color, "--k": i } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
