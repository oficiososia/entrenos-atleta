/**
 * cifra-clave.tsx — LA «cifra clave» de Nexo (docs/marca/HANDOFF.md,
 * «Componentes → Cifra clave»): un bloque de cifras con separadores de 1 px,
 * etiqueta arriba (13, fg-subtle, en caja normal) y el valor grande (700) con
 * su unidad un escalón más pequeña: «184 W», «2 h 9 min», «63,5 km/h».
 *
 * Lo usan el detalle de una actividad (`app/(app)/actividades/[id]/page.tsx`,
 * su héroe en la variante `grande`),
 * la ficha de la lista de actividades (`components/actividades/activity-card.tsx`)
 * y el resumen de la semana (`components/actividades/weekly-summary.tsx`). Antes
 * cada uno tenía su `Tile`/`Metric`/`Kpi`: tarjetas sueltas con un icono encima
 * y la etiqueta en MAYÚSCULAS de 10 px debajo.
 *
 * Sin iconos, a propósito: la etiqueta ya dice qué es cada cifra, y un icono de
 * 16 px repetido en cada celda era la mitad del aspecto «de plantilla».
 *
 * Sin hooks: vale en componentes de servidor y de cliente. La maqueta (columnas,
 * filas a medias, separadores) vive en `cifra-clave.module.css`.
 *
 * El CONTEO (fase 4B): cada número de la cifra va en un `CifraAnimada`
 * (`cifra-animada.tsx`, componente de cliente), que lo cuenta la primera vez
 * que se ve y cuando cambia; el HTML del servidor y el lector de pantalla
 * tienen siempre el valor final. No cuentan los ritmos («4:59/km»: contar un
 * ritmo desde 0:00 no significa nada) ni las cifras con `cuenta={false}` (las
 * fichas de la lista de actividades: una lista entera contando al desplazarse
 * sería ruido).
 */
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { CifraAnimada } from "./cifra-animada";
import styles from "./cifra-clave.module.css";

export type TonoCifra = "exito" | "aviso" | "peligro";

/** Un trozo de una cifra ya formateada: o el número, o su unidad. */
export interface TrozoCifra {
  texto: string;
  unidad: boolean;
}

/**
 * Parte una cifra YA FORMATEADA (lib/actividades/format.ts) en número y
 * unidades, sin recalcular nada: «2h 9min» → 2 · h · 9 · min; «1:50/100m» →
 * 1:50 · /100m; «63,5 km/h» → 63,5 · km/h; «—» → «—» tal cual.
 *
 * La regla: cada palabra que empieza por cifra (o por signo y cifra) aporta su
 * número —dígitos con su `,` `.` `:`— y lo que le cuelga detrás es unidad; las
 * palabras sin cifra al principio son unidad entera. Así el «100» de «/100m» se
 * queda en la unidad, que es donde va.
 */
export function partirCifra(texto: string): TrozoCifra[] {
  if (!/\d/.test(texto)) return [{ texto, unidad: false }];
  const trozos: TrozoCifra[] = [];
  for (const palabra of texto.trim().split(/\s+/)) {
    const m = /^([+\-−≈~]?\d[\d.,:]*)(.*)$/.exec(palabra);
    if (m) {
      trozos.push({ texto: m[1], unidad: false });
      if (m[2]) trozos.push({ texto: m[2], unidad: true });
    } else {
      trozos.push({ texto: palabra, unidad: true });
    }
  }
  return trozos;
}

const TONO: Record<TonoCifra, string> = {
  exito: styles.exito,
  aviso: styles.aviso,
  peligro: styles.peligro,
};

/**
 * El valor con las unidades en pequeño. `clave` identifica la cifra (su
 * etiqueta) para el conteo: con otra clave se cuenta desde cero.
 */
function Valor({ texto, cuenta, clave }: { texto: string; cuenta: boolean; clave: string }) {
  const trozos = partirCifra(texto);
  return (
    <>
      {trozos.map((t, i) =>
        t.unidad ? (
          <span
            key={i}
            className={cn(styles.unidad, t.texto.startsWith("/") && styles.unidadPegada)}
          >
            {t.texto}
          </span>
        ) : (
          // Un espacio fino entre «2 h» y «9 min»: el número no va pegado a la
          // unidad de la cifra anterior.
          <span key={i} className={i > 0 ? "ml-[0.28em]" : undefined}>
            {cuenta && !trozos[i + 1]?.texto.startsWith("/") ? (
              <CifraAnimada texto={t.texto} clave={`${clave}·${i}`} />
            ) : (
              t.texto
            )}
          </span>
        ),
      )}
    </>
  );
}

/**
 * El bloque. Hijos: `<CifraClave>`. Tres columnas; con 1, 2 o 4 cifras se
 * reparte para no dejar huecos (ver el CSS).
 */
export function CifrasClave({
  children,
  enFila,
  fluida,
  sinMarco,
  compacta,
  grande,
  className,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  /** Desde 640 px, todas en una sola fila a partes iguales. */
  enFila?: boolean;
  /** Desde 640 px, tantas columnas de ≥120 px como quepan (listas de ancho variable). */
  fluida?: boolean;
  /** Dentro de algo que ya tiene marco (una tarjeta): solo las rayas de dentro. */
  sinMarco?: boolean;
  /** Valor a 20 px en vez de 28, para listas (la ficha de una actividad). */
  compacta?: boolean;
  /**
   * Las cifras grandes de un héroe de Amanecer (boceto, «cifras»): el número
   * en display a 900, sin rayas, en una fila que salta de línea. La etiqueta
   * va arriba, como en las demás (QA B-23). Va con `sinMarco`.
   */
  grande?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <div
      className={cn(
        sinMarco ? styles.sinMarco : styles.marco,
        compacta && styles.compacta,
        grande && styles.grande,
        className,
      )}
    >
      <dl aria-label={ariaLabel} className={cn(styles.rejilla, enFila && styles.enFila, fluida && styles.fluida)}>
        {children}
      </dl>
    </div>
  );
}

/** Una cifra: etiqueta, valor ya formateado y, si hace falta, un detalle. */
export function CifraClave({
  etiqueta,
  valor,
  detalle,
  tono,
  cuenta = true,
  atenuado,
}: {
  etiqueta: string;
  /** El texto formateado («184 W», «2h 9min»); la unidad se pinta sola en pequeño. */
  valor: string;
  detalle?: ReactNode;
  /** Color de estado del detalle. */
  tono?: TonoCifra;
  /** `false`: el número no cuenta al entrar ni al cambiar (listas largas). */
  cuenta?: boolean;
  /** Un valor supuesto, no medido (la sesión marcada sin datos del reloj: «≈45 min»): en gris. */
  atenuado?: boolean;
}) {
  return (
    <div className={cn(styles.celda, atenuado && styles.atenuado)}>
      <dt className={styles.etiqueta}>{etiqueta}</dt>
      <dd className={styles.valor}>
        <Valor texto={valor} cuenta={cuenta} clave={etiqueta} />
      </dd>
      {detalle != null && (
        <dd className={cn(styles.detalle, tono && TONO[tono])}>{detalle}</dd>
      )}
    </div>
  );
}
