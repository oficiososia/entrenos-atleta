"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { PERIODO_ANTERIOR, PERIODO_SIGUIENTE } from "@/components/layout/transiciones";
import { useDeslizarParaCambiar } from "@/components/ui/use-deslizar-para-cambiar";

import styles from "./calendario.module.css";

/**
 * El contenido del Calendario (la semana o el mes) que se cambia deslizando
 * con el dedo: a la izquierda, el periodo siguiente; a la derecha, el
 * anterior. Las mismas direcciones que las flechas y con su mismo tipo de
 * transición (`PERIODO_*`), así que lo nuevo entra igual que con ellas. Sin
 * límite, como las flechas. El gesto es el de «Hoy»
 * (`components/ui/use-deslizar-para-cambiar.ts`); solo con el dedo.
 *
 * Lo pinta `app/(app)/calendario/page.tsx` dentro de su `<CambioDeContenido>`:
 * es la caja que se desliza y la que se anima al cambiar.
 */
export function DeslizarPeriodo({
  anterior,
  siguiente,
  children,
}: {
  /** La dirección del periodo anterior (la de la flecha ‹). */
  anterior: string;
  /** La del siguiente (la de la flecha ›). */
  siguiente: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const gesto = useDeslizarParaCambiar({
    alSiguiente: () => router.push(siguiente, { scroll: false, transitionTypes: PERIODO_SIGUIENTE }),
    alAnterior: () => router.push(anterior, { scroll: false, transitionTypes: PERIODO_ANTERIOR }),
  });

  return (
    <div className={styles.periodo} {...gesto}>
      {children}
    </div>
  );
}
