"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Link as LinkIcon, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Icon } from "@/components/ui/icon";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useBloquearScroll } from "@/components/ui/use-bloquear-scroll";
import {
  fetchPairingCandidates,
  manuallyPairActivity,
  type CandidateAssignment,
} from "@/app/(app)/actividades/pair-actions";
import { cn } from "@/lib/utils";

const DISCIPLINE_LABEL: Record<string, string> = {
  natacion: "Natación",
  ciclismo: "Ciclismo",
  carrera: "Carrera",
};

export function PairModal({
  activityId,
  activityDateIso,
  currentAssignmentId,
  isManual,
  claseDelDisparador,
  children,
}: {
  activityId: string;
  /** start_date_local — used as anchor for ±3 days lookup. */
  activityDateIso: string;
  currentAssignmentId: string | null;
  isManual: boolean;
  /**
   * El botón que abre el diálogo, con otra forma: la ficha del día lo pinta
   * como una fila de 44 bajo la actividad. Con `children` y su clase, sustituye
   * a la píldora; el diálogo y lo que hace son los mismos.
   */
  claseDelDisparador?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [candidates, setCandidates] = useState<CandidateAssignment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Con el modal abierto, la página de detrás no se desplaza (el mismo bloqueo
  // que las hojas y el diálogo de confirmación).
  useBloquearScroll(open);

  // Abrir el modal es una acción del usuario: el fetch va en el handler (no en
  // un efecto), evitando setState dentro de un efecto ("you might not need an
  // effect"). Se recargan candidatos cada vez que se abre.
  const openModal = () => {
    setOpen(true);
    setLoading(true);
    setError(null);
    const dateOnly = activityDateIso.slice(0, 10);
    fetchPairingCandidates(dateOnly, 3)
      .then((r) => {
        if (r.ok) setCandidates(r.candidates);
        else {
          setCandidates([]);
          setError(r.error);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  };

  const handlePair = (assignmentId: string | null) => {
    setError(null);
    startTransition(async () => {
      const r = await manuallyPairActivity(activityId, assignmentId);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setOpen(false);
    });
  };

  return (
    <>
      {/* La píldora visual mide 22px de alto — por debajo de los 44px de
          `--touch`. Crecerla rompería el diseño de la tarjeta, así que el
          área que responde al dedo crece aparte: un `::after` absoluto que
          se sale arriba y abajo sin tocar el ancho, que ya sobra (91px). El
          pie de la tarjeta deja 12px arriba (gap-3) y 16px abajo (p-4) sin
          ningún otro control, así que el hueco cabe de sobra.
          El inset es -12px y NO -11px: el botón tiene `border` (1px), y el
          `::after` absoluto se coloca respecto al PADDING edge de su
          ancestro posicionado (el propio botón), no respecto al borde
          visible — el spec de CSS lo llama así, "containing block = padding
          edge". Con -11px medía en el navegador real 22+10+10 = 42px (el
          borde de 1px se comía 1px por lado); confirmado con
          `elementFromPoint` a los tres anchos antes de subirlo a -12px, que
          sí da 22+11+11 = 44 real. */}
      {children ? (
        <button type="button" onClick={openModal} className={claseDelDisparador}>
          {children}
        </button>
      ) : (
      <button
        type="button"
        onClick={openModal}
        className={cn(
          "relative inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium pulsable",
          "border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
          "after:absolute after:-inset-y-[12px] after:inset-x-0 after:content-['']",
        )}
        aria-label="Cambiar emparejamiento"
      >
        <LinkIcon className="size-3" aria-hidden />
        Emparejar
        {/* Descasada a mano también es `manual`, pero no tiene pareja que etiquetar. */}
        {isManual && currentAssignmentId && (
          <span className="ml-1 rounded bg-[color:var(--color-brand-soft)] px-1 text-[length:var(--fs-1)] uppercase tracking-wide text-[color:var(--color-brand-text)]">
            manual
          </span>
        )}
      </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pair-modal-title"
        >
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-[color:var(--color-surface)] shadow-xl sm:rounded-2xl">
            {/* Header */}
            <header className="flex items-center justify-between border-b border-[color:var(--color-border)] px-4 py-3">
              <h3
                id="pair-modal-title"
                className="text-sm font-semibold text-[color:var(--color-fg)]"
              >
                Emparejar con un entreno
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="pulsable rounded p-1 text-[color:var(--color-fg-muted)] hover:bg-[color:var(--color-surface-2)]"
                aria-label="Cerrar"
              >
                <Icon name="cerrar" className="size-4" aria-hidden />
              </button>
            </header>

            {/* Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4">
              {loading && (
                <div className="flex items-center gap-2 py-6 text-sm text-[color:var(--color-fg-subtle)]">
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Cargando entrenos cercanos…
                </div>
              )}
              {!loading && error && (
                <div className="flex items-center gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
                  <AlertCircle className="size-4" aria-hidden />
                  {error}
                </div>
              )}
              {!loading && !error && candidates.length === 0 && (
                <p className="py-6 text-center text-sm text-[color:var(--color-fg-subtle)]">
                  No hay entrenos asignados ±3 días alrededor de la actividad.
                </p>
              )}

              {!loading && candidates.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {candidates.map((c) => {
                    const isCurrent = c.id === currentAssignmentId;
                    return (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => handlePair(c.id)}
                          disabled={pending || isCurrent}
                          className={cn(
                            "flex w-full items-start justify-between gap-3 rounded-[var(--radio-control)] border px-3 py-2 text-left pulsable",
                            isCurrent
                              ? "border-[color:var(--color-brand)] bg-[color:var(--color-brand-soft)]"
                              : "border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-2)]",
                            pending && "opacity-50",
                          )}
                        >
                          <div className="flex min-w-0 flex-col">
                            <span className="flex items-center gap-2 text-sm font-medium text-[color:var(--color-fg)]">
                              {c.title}
                              {isCurrent && (
                                <CheckCircle2
                                  className="size-3.5 text-[color:var(--color-brand)]"
                                  aria-hidden
                                />
                              )}
                            </span>
                            <span className="mt-0.5 flex items-center gap-2 text-xs text-[color:var(--color-fg-subtle)]">
                              <time>
                                {new Date(
                                  c.scheduled_date + "T00:00:00",
                                ).toLocaleDateString("es-ES", {
                                  weekday: "short",
                                  day: "numeric",
                                  month: "short",
                                })}
                              </time>
                              {c.scheduled_time && (
                                <span>· {c.scheduled_time.slice(0, 5)}</span>
                              )}
                              {c.discipline_code && (
                                <Badge tone="default">
                                  {DISCIPLINE_LABEL[c.discipline_code] ??
                                    c.discipline_code}
                                </Badge>
                              )}
                              {c.is_taken && !isCurrent && (
                                <span className="text-amber-700 dark:text-amber-400">
                                  · ya tiene actividad
                                </span>
                              )}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Footer */}
            <footer className="flex flex-wrap gap-2 border-t border-[color:var(--color-border)] px-4 py-3">
              {currentAssignmentId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handlePair(null)}
                  disabled={pending}
                >
                  Desemparejar
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
                disabled={pending}
              >
                Cancelar
              </Button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
