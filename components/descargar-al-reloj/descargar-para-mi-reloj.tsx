"use client";

/**
 * «Descargar para mi reloj» — el entreno planificado de UNA sesión como
 * fichero, para importarlo a mano en el reloj o en Zwift. Es el camino de
 * mientras Nexo no pueda mandarlo por intervals.icu (desde el 20-dic-2026 solo
 * con el OAuth de cada atleta, y la app aún no está registrada).
 *
 * Un botón terciario —como «Enviar al reloj» a su lado— que abre una hoja
 * inferior con un formato por fila (la misma lista que «Mandar a mi reloj» de
 * «Hoy», `components/hoy/mandar-a-mi-reloj-hoy.tsx`) y el enlace a la ayuda
 * «Cómo importarlo» (`app/(app)/ayuda/reloj/page.tsx`). Cada fila es un enlace
 * de descarga a `GET /api/reloj/[id]?formato=…`, que genera el fichero en el
 * servidor: aquí no se calcula nada.
 *
 * Qué formatos se ofrecen lo decide `formatosParaElReloj` (puro, el mismo que
 * usa la ruta). Sin pasos (texto libre) no hay botón y se dice en una línea;
 * en la fuerza, nada: ya tiene su fuerza guiada.
 */
import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { Bike, ChevronRight, Download, Watch } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { FORMATOS, motivoEnPantalla, type Disponibilidad, type FormatoDelReloj } from "@/lib/descargar-al-reloj/disponible";
import { cn } from "@/lib/utils";

const ICONO: Record<FormatoDelReloj, typeof Watch> = { fit: Watch, zwo: Bike };

export function DescargarParaMiReloj({
  id,
  titulo,
  disponibilidad,
  className,
  claseDelBoton,
  conMotivo = true,
  disparador: pintarDisparador,
}: {
  /** `workout_assignments.id`. */
  id: string;
  /** Título de la sesión (para la hoja y el nombre accesible). */
  titulo: string;
  disponibilidad: Disponibilidad;
  className?: string;
  /**
   * Para encajar en una fila que ya tiene su estilo de botón (los menores de
   * «Hoy»): un `<button>` con ESA clase en vez del terciario de siempre.
   */
  claseDelBoton?: string;
  /** ¿Se dice en una línea por qué no hay fichero? En «Hoy» no: lo dice el detalle. */
  conMotivo?: boolean;
  /**
   * Un disparador con otra forma (el acceso de «Hoy», en el sitio de «Mandar
   * al reloj» con el interruptor apagado): recibe lo que abre la hoja.
   */
  disparador?: (props: {
    onClick: () => void;
    "aria-haspopup": "dialog";
    "aria-label": string;
  }) => ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const [bajando, setBajando] = useState<FormatoDelReloj | null>(null);
  const cerrar = useCallback(() => setAbierta(false), []);

  if (!disponibilidad.ok) {
    const linea = conMotivo ? motivoEnPantalla(disponibilidad.motivo) : null;
    return linea ? (
      <p className={cn("m-0 text-[length:var(--fs-3)] text-[color:var(--color-fg-muted)]", className)}>{linea}</p>
    ) : null;
  }

  const disparador = {
    onClick: () => {
      setBajando(null);
      setAbierta(true);
    },
    "aria-haspopup": "dialog" as const,
    "aria-label": `Descargar «${titulo}» para mi reloj`,
  };

  return (
    <>
      {pintarDisparador ? (
        pintarDisparador(disparador)
      ) : claseDelBoton ? (
        <button type="button" className={cn("pulsable", claseDelBoton, className)} {...disparador}>
          <Download className="size-5" aria-hidden />
          Descargar para mi reloj
        </button>
      ) : (
        <Button type="button" variant="tertiary" size="sm" className={className} {...disparador}>
          <Download className="size-5" aria-hidden />
          Descargar para mi reloj
        </Button>
      )}

      <Sheet open={abierta} onClose={cerrar} label="Descargar para mi reloj">
        <SheetTitulo>Descargar para mi reloj</SheetTitulo>
        <SheetDescripcion>
          «{titulo}» como fichero, con tus zonas en cada paso. Lo importas tú en tu reloj o en Zwift.
        </SheetDescripcion>

        <ul className="overflow-hidden rounded-[var(--radio-control)] border border-[color:var(--color-border)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)]">
          {disponibilidad.formatos.map((f) => {
            const Icono = ICONO[f];
            return (
              <li key={f}>
                <a
                  href={`/api/reloj/${encodeURIComponent(id)}?formato=${f}`}
                  download
                  onClick={() => setBajando(f)}
                  className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left no-underline pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)] focus-visible:outline-offset-[-2px]"
                >
                  {/* El icono en su pocillo: la fila se lee de un vistazo. */}
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)]">
                    <Icono className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]">{FORMATOS[f].titulo}</span>
                    <span className="line-clamp-2 text-[length:var(--fs-3)] wrap-anywhere text-[color:var(--color-fg-muted)]">
                      {FORMATOS[f].detalle}
                    </span>
                  </span>
                  <Download className="size-5 shrink-0 text-[color:var(--color-fg-subtle)]" strokeWidth={1.75} aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>

        {/* La región viva existe siempre: así se anuncia la descarga. */}
        <p role="status" className="mt-3 text-[length:var(--fs-3)] text-[color:var(--color-fg-muted)] empty:mt-0">
          {bajando ? `Bajando el ${bajando === "fit" ? ".FIT" : ".ZWO"}: lo tendrás en tus descargas.` : ""}
        </p>

        <Link
          href="/ayuda/reloj"
          className="mt-3 flex min-h-11 items-center justify-between gap-2 rounded-[var(--radio-control)] px-1 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)] pulsable"
        >
          Cómo importarlo en Garmin Connect
          <ChevronRight className="size-4 text-[color:var(--color-fg-subtle)]" aria-hidden />
        </Link>

        <Button type="button" variant="outline" size="grande" onClick={cerrar} className="mt-3">
          Cerrar
        </Button>
      </Sheet>
    </>
  );
}
