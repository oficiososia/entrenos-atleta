"use client";

import { Sheet, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import type { ProximaInsignia } from "@/lib/grupo-social/vitrina";

import styles from "./grupo.module.css";
import { FilaDeProxima } from "./vitrina";

/**
 * TODAS LAS PRÓXIMAS de «Mis insignias» (el «Ver todas» de `vitrina.tsx`): las
 * mismas filas compactas que la tarjeta, en el orden de siempre. Cada fila
 * abre la hoja de su insignia (una hoja a la vez: esta se cierra).
 */
export function HojaDeProximas({
  proximas,
  onClose,
  onAbrir,
}: {
  proximas: readonly ProximaInsignia[] | null;
  onClose: () => void;
  onAbrir: (p: ProximaInsignia) => void;
}) {
  return (
    <Sheet open={proximas !== null} onClose={onClose} label="Próximas insignias">
      <SheetTitulo>Próximas insignias</SheetTitulo>
      <SheetDescripcion>Lo que te falta para cada una.</SheetDescripcion>
      {proximas ? (
        <ul className={`${styles.proximas} ${styles.proximasEnHoja}`}>
          {proximas.map((p) => (
            <FilaDeProxima key={`t-${p.titulo}`} p={p} onAbrir={onAbrir} />
          ))}
        </ul>
      ) : null}
    </Sheet>
  );
}
