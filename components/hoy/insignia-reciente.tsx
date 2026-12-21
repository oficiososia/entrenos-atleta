"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Insignia } from "@/components/insignias/insignia";
import type { InsigniaReciente } from "@/lib/grupo-social/en-hoy";
import { cn } from "@/lib/utils";

import styles from "./hoy.module.css";

/**
 * «Nueva insignia» en Hoy (Amanecer): la última que ha ganado en la última
 * semana (`insigniaReciente`, `lib/grupo-social/en-hoy.ts`), en una fila
 * compacta de vidrio que lleva a su vitrina (`/grupo`). Sin insignia reciente,
 * nada. El pin se dibuja con el detalle de 120 px y se muestra a 64 con
 * `zoom` (21-dic-2026: a 120 la tarjeta dejaba mucho hueco a la derecha).
 *
 * Ganar una insignia es uno de los dos momentos que celebran: la PRIMERA vez
 * que la ve en este dispositivo, el pin se pinta con su desbloqueo (sello y
 * destello dorado, `desbloqueo` de `<Insignia>`); las siguientes, quieto. Lo
 * visto se apunta en `localStorage`; si el navegador no deja, no se celebra
 * (mejor callarse que repetir la fiesta en cada visita).
 */

const CLAVE_VISTA = "entrenos:insignia-vista:";

export function InsigniaRecienteVista({ insignia }: { insignia: InsigniaReciente }) {
  const [celebrar, setCelebrar] = useState(false);

  useEffect(() => {
    try {
      const clave = CLAVE_VISTA + insignia.id;
      if (window.localStorage.getItem(clave)) return;
      window.localStorage.setItem(clave, "1");
      // Tras montar: el primer render (servidor) no puede saber si ya la vio.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCelebrar(true);
    } catch {
      // Sin almacenamiento, sin celebración.
    }
  }, [insignia.id]);

  return (
    <Link
      href="/grupo#grupo-insignias"
      className={cn("pulsable pulsable-tarjeta vidrio", styles.insigniaNueva)}
      aria-label={`Nueva insignia: ${insignia.titulo}. Ver tus insignias`}
    >
      <span className={styles.insigniaNuevaPin}>
        <Insignia
          key={celebrar ? "celebra" : "quieta"}
          clave={insignia.clave}
          detalle={insignia.detalle}
          tamano="120"
          desbloqueo={celebrar}
          nombre={insignia.titulo}
        />
      </span>
      <span className={styles.insigniaNuevaTexto}>
        <span className="rotulo">Nueva insignia</span>
        <span className={styles.insigniaNuevaTitulo}>{insignia.titulo}</span>
      </span>
      <ChevronRight className={styles.insigniaNuevaFlecha} aria-hidden />
    </Link>
  );
}
