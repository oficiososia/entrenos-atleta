import { Casilla } from "@/components/ui/casilla";
import { cn } from "@/lib/utils";

import type { ControlesDelMapa } from "./mapa-base";

/**
 * EL BOTÓN «3D» de un mapa (`MapaBase`): enciende y apaga el relieve con la
 * inclinación. Apagado por defecto (decisión del dueño, 18-nov-2026: el
 * relieve pesa en un móvil). Es el chip de elección de la app (`<Casilla>`),
 * arriba a la izquierda del mapa; sin WebGL2 no hay mapa y no sale.
 *
 * Se pasa en `controles` de `MapaBase`: `controles={Boton3d}`.
 */
export function Boton3d({ c, className }: { c: ControlesDelMapa; className?: string }) {
  if (c.sinMapa) return null;
  return (
    <Casilla
      activa={c.tresD}
      disabled={!c.listo}
      onClick={c.alternar3d}
      aria-label="Relieve en 3D"
      className={cn("absolute top-2 left-2 z-[2] shadow-[0_2px_8px_rgb(18_26_38/0.14)] disabled:opacity-60", className)}
    >
      3D
    </Casilla>
  );
}
