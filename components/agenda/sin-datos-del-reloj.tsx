import Link from "next/link";

import { HREF_GRABAR_CON_EL_RELOJ } from "@/lib/integraciones/pasos";
import { cn } from "@/lib/utils";

/**
 * «Sin datos del reloj»: la marca de una sesión que marcaste hecha sin que
 * llegara ninguna actividad (caso (b) de `estadoDelHecho`,
 * `lib/actividades/hecho-del-dia.ts`). Cuenta como hecha, con lo planificado;
 * esto solo dice que no hay medida. Con intervals.icu conectado, al lado, el
 * enlace al paso del asistente de «Integraciones» que enlaza el reloj (el
 * tutorial que ya existe, `?paso=icu-reloj`). Lo pintan la ficha de la sesión
 * (`components/detalle-sesion/ficha-de-sesion.tsx`) y «Hoy» (`components/hoy/hoy-screen.tsx`).
 */
export function SinDatosDelReloj({
  conIntervals,
  className,
}: {
  /** ¿Tiene intervals.icu conectado? Solo entonces sale el enlace. */
  conIntervals: boolean;
  className?: string;
}) {
  return (
    <span
      data-sin-datos-del-reloj
      className={cn(
        "inline-flex min-w-0 flex-wrap items-center gap-x-2 text-[length:var(--fs-2)] text-[color:var(--color-fg-subtle)]",
        className,
      )}
    >
      <span>Sin datos del reloj</span>
      {conIntervals ? (
        <Link
          href={HREF_GRABAR_CON_EL_RELOJ}
          className="inline-flex min-h-11 items-center font-medium text-[color:var(--color-brand)] underline-offset-2 hover:underline"
        >
          Cómo grabarlo
        </Link>
      ) : null}
    </span>
  );
}
