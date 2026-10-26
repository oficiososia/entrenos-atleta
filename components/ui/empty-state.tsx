import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  /** Su ancla en el recorrido del tutorial (`components/bienvenida/recorrido.ts`). */
  tour?: string;
}

/**
 * Estado vacío genérico: icono + título + descripción opcional + acción
 * opcional, en una caja de filete fino y sin fondo (desde el rediseño premium:
 * el borde discontinuo y el icono en su círculo gris eran relleno visual). La usan doce rutas y cuatro
 * gráficas de actividades — es la pieza de más alcance de todo el rediseño por
 * anchos, porque un solo arreglo aquí corrige el mismo fallo en las doce.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ LLEVA UN TOPE DE ANCHO DESDE EL REDISEÑO POR ANCHOS
 * ─────────────────────────────────────────────────────────────────────────
 * Hasta ahora la caja no declaraba ningún `max-width`, y un `<div>` sin tope
 * ocupa el 100% de lo que le dé el padre. El padre casi siempre es `<Page>`
 * puesto directamente encima —así en `/tramos` (`Marco` en `page.tsx`) o en
 * `HoyEmpty`, colgado sin envoltorio de `<Page className={styles.body}>`—, y
 * `<Page>` da 1136px de contenido útil a 1440px de ventana. Medido antes de
 * tocar nada: el vacío de `/tramos` conservaba su alto de 195px pero pasaba
 * de 356 a 1136px de ancho, con el icono de 48px y dos líneas de texto
 * perdidos en el centro de una caja siete veces más ancha que alta. No se
 * leía como «no tienes nada»: se leía como un fallo de maqueta.
 *
 * El arreglo copia el que ya usa `<Prose>` para el mismo problema —texto que
 * no debe ocupar el lienzo entero—: un tope a partir de `sm:` (640px, no
 * `lg:`, por lo mismo que `<Prose>` lo corrigió el 27-ago: el escalón que
 * más duele es tablet, donde `<Page>` ya da 786px de contenido) con
 * `--layout-measure` (48ch, 509px medidos en esta misma app) y centrado con
 * `mx-auto`, de forma que el sobrante quede ALREDEDOR de la caja y no
 * DENTRO de ella. No es un número nuevo: es el que ya usan `<Prose>` y once
 * tarjetas más, así que un vacío y un formulario leen la misma medida.
 *
 * A 390px no se mueve un píxel: `sm:` no dispara por debajo de 640 y el
 * `<div>` sigue ocupando el 100% del padre, exactamente como hoy. El tope de
 * aquí es el de LA CAJA, no el del texto — la descripción ya llevaba su
 * propio `max-w-sm` (384px) y ese sigue siendo el que de verdad evita que una
 * descripción larga (la de `HoyEmpty` ronda 100 caracteres) se lea de punta a
 * punta del contenedor.
 */
export function EmptyState({
  icon = <Inbox className="size-6" aria-hidden />,
  title,
  description,
  action,
  className,
  tour,
}: EmptyStateProps) {
  return (
    <div
      data-tour={tour}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-[color:var(--color-border-subtle)] px-6 py-10 text-center sm:mx-auto sm:max-w-[var(--layout-measure)]",
        className,
      )}
    >
      <div className="flex items-center justify-center text-[color:var(--color-fg-subtle)]">
        {icon}
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">
          {title}
        </h3>
        {description && (
          <p className="max-w-sm text-[length:var(--fs-3)] leading-relaxed text-[color:var(--color-fg-muted)]">
            {description}
          </p>
        )}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
