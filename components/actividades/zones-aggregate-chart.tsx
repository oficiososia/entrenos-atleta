// ESPEJO de entrenos-online/components/carga/zones-aggregate-chart.tsx — adaptado: mismo gráfico y mismos datos, con los tokens visuales de esta app (allí, los de shadcn). Un arreglo aquí debe llevarse allí (y al revés).
import { zoneColor } from "@/lib/design/tokens";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";
import { CifraAnimada } from "@/components/ui/cifra-animada";
import { EntradaDeGrafica } from "@/components/ui/entra-en-pantalla";
import graficas from "@/components/ui/graficas.module.css";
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
 *
 * Movimiento (fase 4B, solo en esta app): la primera vez que se ve, la barra
 * crece de izquierda a derecha (`EntradaDeGrafica`). Al cambiar el periodo,
 * la métrica o el deporte la página se vuelve a pintar EN SU SITIO, así que
 * cada tramo (con su zona como `key`, también los que valen 0) pasa a su
 * valor nuevo deslizándose y estirándose con el muelle (`.tramo` de
 * `components/ui/graficas.module.css`: `translate` + `scale`, nunca `width`).
 * El total cuenta (`CifraAnimada`).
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
  // Dónde empieza cada tramo, en % del total: la suma de los de antes.
  const desde = perZone.reduce<number[]>(
    (acc, b, i) => [...acc, i === 0 ? 0 : acc[i - 1] + Math.max(0, perZone[i - 1].pct)],
    [],
  );

  return (
    <EntradaDeGrafica className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-[color:var(--color-fg-muted)]">
          Total {metricLabel}
        </span>
        <span className="text-sm font-semibold text-[color:var(--color-fg)]">
          <CifraAnimada texto={formatDuration(totalSeconds)} clave={`zonas-${metric}`} />
        </span>
      </div>

      <div
        className="relative h-8 w-full overflow-hidden rounded-full bg-[color:var(--color-surface-2)]"
        role="img"
        aria-label={`Distribución de tiempo en zonas de ${metricLabel}`}
        {...ENTRA.barraHorizontal}
      >
        {perZone.map((b, i) => (
          <div
            key={b.z}
            className={graficas.tramo}
            style={{
              translate: `${desde[i]}% 0`,
              scale: `${Math.max(0, b.pct) / 100} 1`,
              backgroundColor: zoneColor(`Z${b.z}`),
            }}
            title={b.pct > 0 ? `Z${b.z}: ${formatDuration(b.seconds)} (${b.pct.toFixed(0)}%)` : undefined}
          />
        ))}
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
            <span className="flex-1 text-[color:var(--color-fg-muted)]">
              {formatDuration(b.seconds)}
            </span>
            <span className="w-10 text-right text-[color:var(--color-fg-subtle)]">
              {b.pct.toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
    </EntradaDeGrafica>
  );
}
