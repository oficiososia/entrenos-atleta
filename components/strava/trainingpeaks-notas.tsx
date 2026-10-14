import { Info } from "lucide-react";

import { Card } from "@/components/ui/card";

/**
 * Lo que TrainingPeaks aporta a una sesión además de las cifras: lo que el
 * atleta declaró (esfuerzo percibido, sensación, su comentario) y lo que le
 * escribió su entrenador. Lo pinta el detalle de la actividad
 * (`app/(app)/strava/actividad/[id]/page.tsx`), tanto si la sesión llega solo
 * por TrainingPeaks como si Strava o intervals.icu ponen las cifras y
 * TrainingPeaks los comentarios (`lib/actividades/fusion.ts`: `rpe`,
 * `sensacion`, `comentario_atleta`, `comentario_entrenador`).
 *
 * Server Component, sin estado. La pantalla habla de TÚ al atleta.
 */

/**
 * Las escalas de RPE y de sensación son las de TrainingPeaks y no están
 * contrastadas (`docs/specs/importador-tp-atletas/propuesta.md`, en
 * entrenos-online, F2a): se enseña el número tal cual, sin «de 10» ni caras
 * inventadas, y se dice de quién es la escala.
 */
const NUMERO = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

export interface NotasDeTrainingPeaks {
  rpe: number | null;
  sensacion: number | null;
  comentarioAtleta: string | null;
  comentarioEntrenador: string | null;
}

/** ¿Hay algo que enseñar? Una nota vacía no pinta ni la tarjeta. */
export function hayNotasDeTrainingPeaks(n: NotasDeTrainingPeaks): boolean {
  return n.rpe != null || n.sensacion != null || !!n.comentarioAtleta || !!n.comentarioEntrenador;
}

export function NotasDeTrainingPeaksCard({ notas }: { notas: NotasDeTrainingPeaks }) {
  if (!hayNotasDeTrainingPeaks(notas)) return null;
  const hayEscalas = notas.rpe != null || notas.sensacion != null;

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5" aria-label="Notas de TrainingPeaks">
      <h2 className="text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
        Notas de TrainingPeaks
      </h2>

      {hayEscalas && (
        <dl className="grid grid-cols-2 gap-3 sm:max-w-sm">
          {notas.rpe != null && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
                Esfuerzo percibido (RPE)
              </dt>
              <dd className="text-2xl font-semibold tabular-nums text-[color:var(--color-fg)]">
                {NUMERO.format(notas.rpe)}
              </dd>
            </div>
          )}
          {notas.sensacion != null && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
                Cómo te sentiste
              </dt>
              <dd className="text-2xl font-semibold tabular-nums text-[color:var(--color-fg)]">
                {NUMERO.format(notas.sensacion)}
              </dd>
            </div>
          )}
        </dl>
      )}
      {hayEscalas && (
        <p className="-mt-2 text-xs text-[color:var(--color-fg-subtle)]">
          Los números son los de la escala de TrainingPeaks.
        </p>
      )}

      {notas.comentarioAtleta && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-medium text-[color:var(--color-fg-muted)]">Lo que escribiste</h3>
          <p className="whitespace-pre-wrap rounded-md bg-[color:var(--color-surface-2)] px-3 py-2 text-sm text-[color:var(--color-fg)]">
            {notas.comentarioAtleta}
          </p>
        </div>
      )}

      {notas.comentarioEntrenador && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-medium text-[color:var(--color-fg-muted)]">Lo que te escribió tu entrenador</h3>
          <p className="whitespace-pre-wrap rounded-md bg-[color:var(--color-surface-2)] px-3 py-2 text-sm text-[color:var(--color-fg)]">
            {notas.comentarioEntrenador}
          </p>
        </div>
      )}
    </Card>
  );
}

/**
 * El aviso que ocupa el sitio de la gráfica, las zonas y el mapa en una sesión
 * que solo llega por TrainingPeaks: no los trae, y una pantalla sin ellos sin
 * decir por qué parece rota.
 */
export function AvisoSoloTrainingPeaks() {
  return (
    <aside
      role="note"
      className="flex items-start gap-3 rounded-xl border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-fg-muted)]"
    >
      <Info className="mt-0.5 size-4 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
      <p>
        Esta sesión llega solo desde TrainingPeaks, que trae el resumen (tiempo, distancia, pulso y potencia medios)
        pero no la hora, ni la gráfica, ni las zonas, ni las vueltas, ni el mapa. Por eso aquí no hay nada de eso.
      </p>
    </aside>
  );
}
