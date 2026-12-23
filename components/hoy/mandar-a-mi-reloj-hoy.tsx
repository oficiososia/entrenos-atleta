"use client";

/**
 * «Mandar a mi reloj» en «Hoy»: UNA entrada que abre una hoja con lo que se
 * puede mandar — el entreno del día en foco y lo que queda de semana. Antes
 * eran dos botones sueltos con el mismo texto (ver `mandar-a-mi-reloj.ts`).
 *
 * El envío es el de siempre: `useMandarAMiReloj` (la misma server action y los
 * mismos avisos que el botón del día en el calendario). La hoja NO se cierra
 * al mandar: el resultado («Enviado», «tu Garmin no recibe entrenos»…) se lee
 * en ella, y se queda escrito bajo el botón al cerrarla.
 *
 * Desde el 28-oct el botón es un ACCESO de la rejilla de «Hoy» (`accesos.tsx`):
 * el último resultado se lee en su línea de detalle en vez de debajo.
 */

import { useCallback, useState } from "react";
import { CalendarDays, CalendarRange, Loader2, Watch } from "lucide-react";
import { Icon } from "@/components/ui/icon";

import { Sheet, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { AvisoDeMandar, useMandarAMiReloj } from "@/components/intervals-icu/boton-mandar-a-mi-reloj";
import { cn } from "@/lib/utils";

import { CLASE_ACCESO, ContenidoDeAcceso } from "./accesos";
import type { OpcionMandar } from "./mandar-a-mi-reloj";

export function MandarAMiRelojHoy({
  opciones,
  claseDelBoton,
  envio,
  idDelResultado,
}: {
  opciones: readonly OpcionMandar[];
  /**
   * El botón principal bajo la sesión (dirección A, 23-dic-2026): «Mandar al
   * reloj» con su icono y esta clase. Sin ella, la fila de la lista de antes.
   */
  claseDelBoton?: string;
  /**
   * El envío, si lo lleva quien pinta el botón: así puede escribir el último
   * resultado a la vista bajo los botones (con `idDelResultado`), no en un
   * `title` que nadie lee. Sin él, el envío es de este componente.
   */
  envio?: ReturnType<typeof useMandarAMiReloj>;
  /** El `id` de esa línea visible: el botón la cita con `aria-describedby`. */
  idDelResultado?: string;
}) {
  const [abierta, setAbierta] = useState(false);
  const [elegida, setElegida] = useState<OpcionMandar["id"] | null>(null);
  const propio = useMandarAMiReloj();
  const { pendiente, aviso, mandar } = envio ?? propio;
  const cerrar = useCallback(() => setAbierta(false), []);

  if (opciones.length === 0) return null;

  return (
    <>
      {claseDelBoton ? (
        <button
          type="button"
          className={claseDelBoton}
          onClick={() => setAbierta(true)}
          aria-haspopup="dialog"
          data-tour="hoy-reloj"
          aria-describedby={aviso && idDelResultado ? idDelResultado : undefined}
        >
          <Watch className="size-5" aria-hidden />
          Mandar al reloj
        </button>
      ) : (
        <button
          type="button"
          className={CLASE_ACCESO}
          onClick={() => setAbierta(true)}
          aria-haspopup="dialog"
          data-tour="hoy-reloj"
        >
          <ContenidoDeAcceso
            icono={<Watch />}
            etiqueta="Mandar al reloj"
            // Con la hoja cerrada, el último resultado se queda aquí (sin volver a anunciarse).
            detalle={aviso ? aviso.texto : "Hoy o la semana"}
          />
        </button>
      )}

      <Sheet open={abierta} onClose={cerrar} label="Mandar a mi reloj">
        <SheetTitulo>Mandar a mi reloj</SheetTitulo>
        <SheetDescripcion>Llega a tu calendario de intervals.icu y, de ahí, a tu reloj.</SheetDescripcion>

        <ul className="overflow-hidden rounded-[var(--radio-control)] border border-[color:var(--color-border)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)]">
          {opciones.map((o) => {
            const Icono = o.id === "dia" ? CalendarDays : CalendarRange;
            const enviando = pendiente && elegida === o.id;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => {
                    setElegida(o.id);
                    mandar(o.desde, o.hasta);
                  }}
                  className={cn(
                    "flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)] disabled:cursor-not-allowed",
                    pendiente && !enviando && "opacity-50",
                  )}
                >
                  <Icono className="size-5 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]">{o.titulo}</span>
                    <span className="line-clamp-2 text-[length:var(--fs-3)] wrap-anywhere text-[color:var(--color-fg-muted)]">{o.detalle}</span>
                  </span>
                  {enviando ? (
                    <Loader2 className="size-5 shrink-0 animate-spin text-[color:var(--color-fg-muted)]" role="img" aria-label="Mandando…" />
                  ) : (
                    <Icon name="enviar" className="size-5 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <AvisoDeMandar aviso={aviso} className="mt-3 empty:mt-0" />

        {/* El cierre es el secundario de las hojas: `outline` `grande`, como el
            «Cancelar» de «Cómo te ha ido» (QA 9-nov, A-13). */}
        <Button type="button" variant="outline" size="grande" onClick={cerrar} className="mt-4">
          Cerrar
        </Button>
      </Sheet>
    </>
  );
}
