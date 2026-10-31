"use client";

/**
 * `<TirarParaRecargar>` — el indicador de «tirar para recargar» y el gesto que
 * lo mueve (`useTirarParaRecargar`, `components/ui/use-tirar-para-recargar.ts`).
 * Se pone como PRIMER hijo del `<Page>` de la pantalla («Hoy» y «Actividades»):
 * es `position: fixed`, así que no ocupa sitio ni abre hueco en la columna, y
 * se centra sobre ese `<Page>`.
 *
 * Un círculo con una flecha que gira con el tirón (media vuelta al llegar al
 * umbral, y entonces se marca) y, mientras recarga, el giro de siempre
 * (`Loader2`, `animate-spin`, que se mantiene con reduced-motion porque dice
 * «estoy en ello»). Es decorativo (`aria-hidden`): recargar no cambia nada que
 * no se pueda pedir de otra forma (volver a entrar en la pantalla).
 */
import { useRef } from "react";
import { ArrowDown, Loader2 } from "lucide-react";

import { useTirarParaRecargar } from "@/components/ui/use-tirar-para-recargar";

import styles from "./tirar-para-recargar.module.css";

export function TirarParaRecargar() {
  const indicador = useRef<HTMLDivElement>(null);
  const flecha = useRef<HTMLSpanElement>(null);
  const { recargando } = useTirarParaRecargar({ indicador, flecha });

  return (
    <div ref={indicador} className={styles.indicador} data-recargando={recargando || undefined} aria-hidden>
      <span ref={flecha} className={styles.flecha}>
        <ArrowDown className="size-5" strokeWidth={2.25} />
      </span>
      <Loader2 className={`${styles.giro} size-5 animate-spin`} strokeWidth={2.25} />
    </div>
  );
}
