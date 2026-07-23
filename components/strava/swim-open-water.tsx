import { Clock, Gauge, Heart, MapPin, Waves } from "lucide-react";

import {
  formatDistance,
  formatDuration,
  formatHR,
  formatSwimPace,
} from "@/lib/strava/format";
import { Card } from "@/components/ui/card";

/**
 * Vista de natación en AGUAS ABIERTAS: en lugar de la tabla de largos (que en
 * aguas abiertas viene vacía porque no hay piscina), muestra las métricas GPS
 * que sí tienen sentido — distancia, ritmo /100m, tiempo y FC media.
 *
 * El mapa se pinta aparte reutilizando `<ActivityMap>` en la página de detalle;
 * aquí solo resumimos los números. Degrada con "—" si falta un dato (nunca un 0
 * inventado).
 */
export function SwimOpenWater({
  distanceM,
  movingTimeS,
  avgSpeedMs,
  avgHr,
}: {
  distanceM: number | null;
  movingTimeS: number | null;
  avgSpeedMs: number | null;
  avgHr: number | null;
}) {
  const items: { icon: typeof MapPin; label: string; value: string }[] = [
    { icon: MapPin, label: "Distancia", value: formatDistance(distanceM) },
    { icon: Gauge, label: "Ritmo /100m", value: formatSwimPace(avgSpeedMs) },
    { icon: Clock, label: "Tiempo", value: formatDuration(movingTimeS) },
  ];
  if (avgHr != null) {
    items.push({ icon: Heart, label: "FC media", value: formatHR(avgHr) });
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        <Waves
          className="size-4 text-[color:var(--color-fg-muted)]"
          aria-hidden
        />
        <h3 className="text-sm font-semibold text-[color:var(--color-fg)]">
          Aguas abiertas
        </h3>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex flex-col gap-1">
            <Icon
              className="size-4 text-[color:var(--color-fg-subtle)]"
              aria-hidden
            />
            <dd className="mt-0.5 text-base tabular-nums text-[color:var(--color-fg)]">
              {value}
            </dd>
            <dt className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
              {label}
            </dt>
          </div>
        ))}
      </dl>

      <p className="mt-3 text-[11px] text-[color:var(--color-fg-subtle)]">
        Nado con GPS: sin largos ni SWOLF (no hay piscina). El ritmo se calcula
        desde la velocidad media del trazado.
      </p>
    </Card>
  );
}
