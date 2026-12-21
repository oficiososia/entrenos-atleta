import { MiniaturaDeDemostracion } from "@/components/ejercicios/demostracion";
import { Icon } from "@/components/ui/icon";

import {
  formatRest,
  formatStrengthDose,
  type StrengthItem,
} from "@/lib/athlete/strength";

/**
 * La lista de EJERCICIOS de una sesión de fuerza.
 *
 * Antes de esto el atleta abría una sesión de gimnasio y veía una tarjeta
 * titulada «Entreno» cuyo cuerpo entero era `4 x 5 (10) ~80% 1RM. R:2m30` —
 * la dosis, sin ningún ejercicio. No es que no se pintaran: es que no existían
 * en la base de datos.
 *
 * Decisiones de pintado:
 *  · El PRINCIPAL va marcado. Es el que lleva la carga del día y el que el
 *    atleta no debe saltarse si va justo de tiempo.
 *  · El `%1RM` solo aparece cuando existe. Una plancha no tiene porcentaje, y
 *    escribir «0%» sería prescribirle algo que nadie le dijo.
 *  · El aviso de ejecución se pinta debajo, en pequeño: es lo que evita que
 *    haga el movimiento mal, así que no puede quedar escondido tras un tap.
 *  · Si el catálogo tiene cómo se hace, una miniatura a la izquierda que abre
 *    la demostración en una hoja. Sin media, la fila queda como antes.
 */
export function StrengthList({ items }: { items: StrengthItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="mt-3">
      <div className="flex items-center gap-1.5 text-[0.75rem] font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
        <Icon name="fuerza" aria-hidden className="h-3 w-3" />
        Ejercicios
      </div>

      <ol className="mt-1.5 flex flex-col gap-1.5">
        {items.map((item) => (
          <li
            key={item.ord}
            className="flex items-start gap-2.5 rounded-md border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface)] px-2.5 py-2"
          >
            <MiniaturaDeDemostracion media={item.media} nombre={item.name} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-[color:var(--color-fg)]">
                  <span className="text-[color:var(--color-fg-subtle)]">
                    {item.ord}.
                  </span>{" "}
                  {item.name}
                  {item.principal && (
                    <span className="ml-1.5 rounded-sm bg-[color:var(--color-brand-soft)] px-1 py-0.5 align-middle text-[length:var(--fs-1)] font-medium uppercase tracking-wide text-[color:var(--color-brand-text)]">
                      Principal
                    </span>
                  )}
                </span>

                <span className="shrink-0 text-right text-sm font-medium text-[color:var(--color-fg)]">
                  {formatStrengthDose(item)}
                </span>
              </div>

              <div className="mt-0.5 text-xs text-[color:var(--color-fg-muted)]">
                Descanso {formatRest(item.rest_s)}
              </div>

              {item.note && (
                <p className="mt-1 text-xs leading-snug text-[color:var(--color-fg-subtle)]">
                  {item.note}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
