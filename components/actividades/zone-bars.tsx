import { Icon } from "@/components/ui/icon";

import { bucketColor } from "@/lib/design/tokens";
import { totalZoneTime, type ZoneBucket } from "@/lib/actividades/zones";
import { formatDuration } from "@/lib/actividades/format";
import { Card } from "@/components/ui/card";
import { CifraAnimada } from "@/components/ui/cifra-animada";
import { EntradaDeGrafica } from "@/components/ui/entra-en-pantalla";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";

/**
 * El tiempo en zonas de UNA actividad (pulso o potencia): la barra apilada y
 * el desglose por zona. Movimiento (fase 4B): la primera vez que se ve, las
 * barras crecen de izquierda a derecha (`EntradaDeGrafica`) y el total cuenta
 * (`CifraAnimada`).
 */

export function ZoneBars({
  buckets,
  kind,
  title,
}: {
  buckets: ZoneBucket[];
  kind: "hr" | "power";
  title: string;
}) {
  const total = totalZoneTime(buckets);
  if (total <= 0) return null;
  // La actividad trae 5 cubos de FC / 7 de potencia; el color sale de traducir
  // cada uno a la zona del entrenador que significa esa misma intensidad
  // (ver `bucketToZone`), no de un índice crudo de paleta.
  const colorOf = (i: number) => bucketColor(i, buckets.length);

  return (
    <Card className="p-4">
      <EntradaDeGrafica>
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[color:var(--color-fg)]">
            <Icon
              name={kind === "hr" ? "pulso" : "potencia"}
              className="size-4 text-[color:var(--color-fg-muted)]"
              aria-hidden
            />
            {title}
          </h3>
          <span className="text-xs text-[color:var(--color-fg-muted)]">
            Total <CifraAnimada texto={formatDuration(total)} clave={kind} />
          </span>
        </div>

        {/* Barra apilada total */}
        <div
          className="mb-3 flex h-3 w-full overflow-hidden rounded-full bg-[color:var(--color-surface-2)]"
          {...ENTRA.barraHorizontal}
          role="img"
          aria-label={`Distribución de tiempo en zonas de ${kind === "hr" ? "FC" : "potencia"}`}
        >
          {buckets.map((b, i) => {
            const w = total > 0 ? ((b.time ?? 0) / total) * 100 : 0;
            if (w <= 0) return null;
            return (
              <span
                key={i}
                style={{
                  width: `${w}%`,
                  backgroundColor: colorOf(i),
                }}
                title={`Z${i + 1}: ${formatDuration(b.time)}`}
              />
            );
          })}
        </div>

        {/* Listado detallado */}
        <ul className="flex flex-col gap-1.5">
          {buckets.map((b, i) => {
            const t = b.time ?? 0;
            const pct = total > 0 ? (t / total) * 100 : 0;
            const color = colorOf(i);
            const rangeLabel =
              b.max === -1
                ? `${b.min}+`
                : `${b.min}–${b.max}`;
            return (
              <li key={i} className="flex items-center gap-2 text-xs">
                <span
                  className="inline-block size-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: color }}
                  aria-hidden
                />
                <span className="w-7 font-semibold text-[color:var(--color-fg)]">
                  Z{i + 1}
                </span>
                <span className="w-20 text-[color:var(--color-fg-muted)]">
                  {rangeLabel}
                </span>
                <span className="flex-1">
                  <span
                    {...ENTRA.barraHorizontal}
                    className="block h-1.5 rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: color,
                      minWidth: pct > 0 ? "4px" : "0",
                    }}
                  />
                </span>
                <span className="w-12 text-right text-[color:var(--color-fg)]">
                  {formatDuration(t)}
                </span>
                <span className="w-10 text-right text-[color:var(--color-fg-muted)]">
                  {pct.toFixed(0)}%
                </span>
              </li>
            );
          })}
        </ul>
      </EntradaDeGrafica>
    </Card>
  );
}

