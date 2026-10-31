"use client";

/**
 * `<EntradaEscalonada>` — los bloques principales de una pantalla entran uno
 * detrás de otro (fundido + `--mov-y`, 35 ms entre cada uno, los seis
 * primeros) al MONTARSE la pantalla, y nunca más.
 *
 * La animación es la utilidad `.entrada-escalonada` de `app/globals.css`, que
 * solo se aplica mientras el contenedor lleva `data-entrando`. Este componente
 * existe para QUITARLO: una animación CSS arranca cada vez que entra un nodo
 * nuevo, y sin el atributo temporal se repetiría en todo lo que se monta
 * después dentro de la misma pantalla —el bloque de otro día en «Hoy», la
 * vista Mes del calendario, la tarjeta que trae una revalidación—. Con él, lo
 * que llega pasada la entrada aparece directo; un re-render o un
 * `router.refresh()` no recrean el contenedor y no la repiten.
 *
 * El atributo va en el HTML desde el servidor: en la primera carga la entrada
 * se ve en el primer pintado, sin el destello que daría ponerlo al hidratar.
 *
 * Se puede anidar (en «Hoy», la columna de la sesión dentro de la pantalla):
 * el de dentro obedece al de fuera, así que si se monta después de la entrada
 * de la pantalla tampoco anima. El de fuera no anima al bloque que contiene a
 * otro (ver la regla en globals.css), para no fundir dos veces.
 *
 * Lo usan las pantallas con `<Pantalla entrada="escalonada">`
 * (`components/layout/transiciones.tsx`): Hoy, Calendario, Actividades,
 * Analítica, Ajustes y Objetivos.
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Lo que dura la entrada entera, con margen: el sexto bloque sale a los
 * 5 × 35 ms y anima `--dur-slow` (320 ms), o sea ~500 ms.
 */
const DURA_LA_ENTRADA_MS = 700;

/** ¿Está entrando la pantalla? `null`: no hay un contenedor por encima. */
const Entrando = createContext<boolean | null>(null);

export function EntradaEscalonada({
  children,
  className,
}: {
  children: ReactNode;
  /**
   * El contenedor ES la columna (sus hijos son los bloques). Para no añadir
   * una caja, `contents`.
   */
  className?: string;
}) {
  const dePadre = useContext(Entrando);
  const [propio, setPropio] = useState(true);

  useEffect(() => {
    if (dePadre !== null) return;
    const t = window.setTimeout(() => setPropio(false), DURA_LA_ENTRADA_MS);
    return () => window.clearTimeout(t);
  }, [dePadre]);

  const entrando = dePadre ?? propio;

  return (
    <Entrando.Provider value={entrando}>
      <div className={cn("entrada-escalonada", className)} data-entrando={entrando ? "" : undefined}>
        {children}
      </div>
    </Entrando.Provider>
  );
}
