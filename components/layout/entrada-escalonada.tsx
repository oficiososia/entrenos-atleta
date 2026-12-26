"use client";

/**
 * `<EntradaEscalonada>` — los bloques principales de una pantalla entran uno
 * detrás de otro (fundido + `--mov-y`, 35 ms entre cada uno, los seis
 * primeros) al MONTARSE la pantalla, y nunca más.
 *
 * La animación es la utilidad `.entrada-escalonada` de `app/globals.css`, que
 * solo se aplica mientras el contenedor lleva `data-entrando`. Este componente
 * existe para PONERLO Y QUITARLO: una animación CSS arranca cada vez que entra
 * un nodo nuevo, y sin el atributo temporal se repetiría en todo lo que se
 * monta después dentro de la misma pantalla —el bloque de otro día en «Hoy»,
 * la vista Mes del calendario, la tarjeta que trae una revalidación—. Con él,
 * lo que llega pasada la entrada aparece directo; un re-render o un
 * `router.refresh()` no recrean el contenedor y no la repiten.
 *
 * LOS BLOQUES ESTÁN A LA VISTA POR DEFECTO (25-dic-2026). El atributo NO va en
 * el HTML del servidor: lo pone `animarEntrada` (`components/forma/entrada.ts`)
 * cuando React monta la pantalla en el navegador (al cambiar de pestaña, al
 * entrar a un detalle) y solo si la entrada va a correr: el reloj de las
 * animaciones al día, y un vigía que lo quita si a los 400 ms los bloques no
 * han avanzado. Antes venía puesto desde el servidor, y sin JavaScript no se
 * iba nunca; con el reloj parado (una página que no pinta cuadros) los seis
 * primeros bloques se quedaban en su primer fotograma, a opacidad 0. Lo que
 * llega en el HTML del servidor (una carga completa) ya está pintado cuando
 * React lo hidrata: se queda como está, sin entrada; esconderlo para fundirlo
 * sería un parpadeo.
 *
 * Se puede anidar (en «Hoy», la columna de la sesión dentro de la pantalla):
 * el de dentro obedece al de fuera (la regla de globals.css mira también el
 * atributo del contenedor de arriba), así que si se monta después de la
 * entrada de la pantalla tampoco anima. El de fuera no anima al bloque que
 * contiene a otro, para no fundir dos veces.
 *
 * Lo usan las pantallas con `<Pantalla entrada="escalonada">`
 * (`components/layout/transiciones.tsx`): Hoy, Calendario, Actividades,
 * Analítica, Ajustes y Objetivos.
 */

import { createContext, useContext, type ReactNode } from "react";

import { useEntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import type { OpcionesDeEntrada } from "@/components/forma/entrada";
import { cn } from "@/lib/utils";

/**
 * El atributo que enciende la regla de globals.css y lo que dura la entrada
 * entera, con margen: el sexto bloque sale a los 5 × 35 ms y anima
 * `--dur-slow` (320 ms), o sea ~500 ms.
 */
const DE_LA_PANTALLA: OpcionesDeEntrada = { atributo: "data-entrando", dura: 700 };

/** ¿Hay un contenedor por encima? El de dentro no arranca la suya: obedece al de fuera. */
const Dentro = createContext(false);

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
  const dentro = useContext(Dentro);
  const ref = useEntradaDeTrazos(!dentro, DE_LA_PANTALLA);

  return (
    <Dentro.Provider value>
      <div ref={ref} className={cn("entrada-escalonada", className)}>
        {children}
      </div>
    </Dentro.Provider>
  );
}
