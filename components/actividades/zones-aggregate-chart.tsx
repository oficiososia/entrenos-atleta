// ESPEJO de entrenos-online/components/strava/zones-aggregate-chart.tsx — adaptado: mismo gráfico y mismos datos, con los tokens visuales de esta app (allí, los de shadcn). Un arreglo aquí debe llevarse allí (y al revés).
import { zoneColor } from "@/lib/design/tokens";
import { formatDuration } from "@/lib/actividades/format";
import type {
  AggregatedZones,
  ZoneMetric,
} from "@/lib/actividades/zones-aggregate";

/**
 * Server component: barra horizontal apilada (rounded-full h-8) con leyenda.
 *
 * El color va por `zoneColor()` (fuente única, `lib/design/tokens.ts`). Antes
 * componía el nombre del token a mano —`var(--zone-${b.z})`— contra la paleta
 * vieja de 7 zonas; al unificarla con la del entrenador, este gráfico entero
 * se quedó SIN color y en silencio, porque una variable CSS inexistente no
 * lanza error: la propiedad simplemente no se aplica.
 */
export function ZonesAggregateChart({
  data,
  metric,
}: {
  data: AggregatedZones;
  metric: ZoneMetric;
}) {
  const { totalSeconds, perZone } = data;
  const metricLabel =
    metric === "hr" ? "FC" : metric === "power" ? "Potencia" : "Ritmo";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-[color:var(--color-fg-muted)]">
          Total {metricLabel}
        </span>
        <span className="text-sm font-semibold tabular-nums text-[color:var(--color-fg)]">
          {formatDuration(totalSeconds)}
        </span>
      </div>

      <div
        className="flex h-8 w-full overflow-hidden rounded-full bg-[color:var(--color-surface-2)]"
        role="img"
        aria-label={`Distribución de tiempo en zonas de ${metricLabel}`}
      >
        {perZone.map((b) => {
          if (b.pct <= 0) return null;
          return (
            <div
              key={b.z}
              style={{
                width: `${b.pct}%`,
                backgroundColor: zoneColor(`Z${b.z}`),
              }}
              title={`Z${b.z}: ${formatDuration(b.seconds)} (${b.pct.toFixed(0)}%)`}
            />
          );
        })}
      </div>

      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
        {perZone.map((b) => (
          <li key={b.z} className="flex items-center gap-2 text-xs">
            <span
              className="inline-block size-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: zoneColor(`Z${b.z}`) }}
              aria-hidden
            />
            <span className="w-7 font-semibold text-[color:var(--color-fg)]">
              Z{b.z}
            </span>
            <span className="flex-1 tabular-nums text-[color:var(--color-fg-muted)]">
              {formatDuration(b.seconds)}
            </span>
            <span className="w-10 text-right tabular-nums text-[color:var(--color-fg-subtle)]">
              {b.pct.toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
