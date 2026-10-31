/**
 * Lista de intervalos detectados heurísticamente sobre los streams reales
 * (ver `lib/actividades/intervals-detect.ts`).
 *
 * Server component — no necesita estado. La interacción opcional (hover sobre
 * un item para resaltar en el chart) se expone como prop `onItemHover` pero
 * no se cablea aquí; queda como anclaje para C2 si lo necesita.
 *
 * Con más de 8 intervalos, en el móvil sale plegada (`PlegadoEnMovil`, el
 * único trozo de cliente). Cada fila son cuatro piezas cortas en línea y cabe
 * a 360 px: no hace falta scroll de lado.
 */

import { Info } from "lucide-react";

import {
  formatHR,
  formatPaceFromSec,
  formatPower,
  formatTimePrecise,
} from "@/lib/actividades/format";
import { zoneColor, zoneFgColor } from "@/lib/design/tokens";
import { PlegadoEnMovil } from "@/components/ui/plegado-en-movil";
import type { AutoInterval } from "@/lib/actividades/intervals-detect";
import type { DisciplineCode } from "@/lib/workouts/stringify";

export interface AutoIntervalsListProps {
  intervals: AutoInterval[];
  discipline: DisciplineCode | null;
  /** Hook opcional para integraciones futuras (highlight en chart). */
  onItemHover?: (interval: AutoInterval | null) => void;
}

function formatDurationMmSs(s: number): string {
  return formatTimePrecise(s);
}

/**
 * Convierte ritmo s/km (carrera) al formato "M:SS/km". Para natación, los
 * valores ya son s/100m — usamos `formatPaceFromSec` que renderiza "/100m".
 * Distinguimos por disciplina.
 */
function formatPrimaryPace(
  secPer: number,
  discipline: DisciplineCode | null,
): string {
  if (discipline === "natacion") return formatPaceFromSec(secPer);
  // carrera: M:SS/km
  if (!Number.isFinite(secPer) || secPer <= 0) return "—";
  const min = Math.floor(secPer / 60);
  let sec = Math.round(secPer % 60);
  let m = min;
  if (sec === 60) {
    sec = 0;
    m += 1;
  }
  return `${m}:${String(sec).padStart(2, "0")}/km`;
}

function PrimaryValue({
  interval,
  discipline,
}: {
  interval: AutoInterval;
  discipline: DisciplineCode | null;
}) {
  if (interval.basis === "power") {
    return <span>{formatPower(interval.mean_watts)}</span>;
  }
  if (interval.basis === "pace" && interval.mean_pace_s_per_km != null) {
    return <span>{formatPrimaryPace(interval.mean_pace_s_per_km, discipline)}</span>;
  }
  return <span>{formatHR(interval.mean_hr)}</span>;
}

export function AutoIntervalsList({
  intervals,
  discipline,
}: AutoIntervalsListProps) {
  if (!intervals || intervals.length === 0) return null;

  return (
    <section
      className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
      aria-label="Intervalos detectados"
    >
      <header className="mb-3 flex items-center gap-2">
        <h3 className="text-sm font-semibold text-[color:var(--color-fg)]">
          Intervalos detectados
        </h3>
        <span
          className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide text-[color:var(--color-fg-muted)]"
          title={
            "Detectado automáticamente: tramos sostenidos por encima del 90% " +
            "del umbral del atleta. Heurística — no sustituye a las vueltas " +
            "del dispositivo."
          }
        >
          <Info className="size-3" aria-hidden />
          Heurística
        </span>
      </header>

      <PlegadoEnMovil filas={intervals.length} cuantas={`${intervals.length} intervalos`}>
        <ul className="space-y-1.5">
          {intervals.map((iv, i) => {
            const zoneCode = iv.zone != null ? `Z${iv.zone}` : null;
            const zoneLabel = zoneCode ?? "—";
            // La tinta la decide el token, no el gusto: con la paleta del
            // entrenador Z1–Z7 son tonos claros y el blanco de antes quedaba
            // ilegible encima (Z6 daba 2.26:1).
            const badgeBg = zoneCode
              ? zoneColor(zoneCode)
              : "var(--color-fg-subtle)";
            const badgeFg = zoneCode
              ? zoneFgColor(zoneCode)
              : "var(--color-brand-fg)";
            const showHrSecondary =
              iv.basis !== "hr" && iv.mean_hr != null && iv.mean_hr > 0;

            return (
              <li
                key={`${iv.start_s}-${i}`}
                data-start-s={iv.start_s}
                className="flex items-center gap-3 rounded-md border border-[color:var(--color-border)]/60 bg-[color:var(--color-surface-2)]/50 px-3 py-2 text-sm"
              >
                <span
                  className="inline-flex h-6 min-w-[2.25rem] items-center justify-center rounded px-1.5 text-[11px] font-semibold"
                  style={{ backgroundColor: badgeBg, color: badgeFg }}
                  aria-label={`Zona ${zoneLabel}`}
                >
                  {zoneLabel}
                </span>

                <span className="w-14 text-[color:var(--color-fg-muted)]">
                  {formatDurationMmSs(iv.duration_s)}
                </span>

                <span className="flex-1 font-medium text-[color:var(--color-fg)]">
                  <PrimaryValue interval={iv} discipline={discipline} />
                </span>

                {showHrSecondary && (
                  <span className="text-[color:var(--color-fg-muted)]">
                    {formatHR(iv.mean_hr)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </PlegadoEnMovil>

      <p className="mt-3 text-[10px] text-[color:var(--color-fg-muted)]">
        Tramos ≥ 30s por encima del 90% del umbral del atleta sobre la métrica
        primaria de la disciplina.
      </p>
    </section>
  );
}
