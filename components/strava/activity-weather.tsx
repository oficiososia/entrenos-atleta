import { Droplets, Thermometer, TriangleAlert, Wind } from "lucide-react";

import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import type { RegistroClimaActividad } from "@/lib/strava/weather-capture";
import { bandaWbgt, type BandaWbgt } from "@/lib/strava/weather-view";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

/**
 * Panel de clima de una actividad — la razón de ser: el atleta tenía la
 * temperatura del termómetro y nada más, y esa cifra sola MIENTE sobre el
 * castigo real. Dos rodajes de este atleta a 28,7 °C acabaron con un WBGT de
 * 25,8 y 27,2 según la humedad (34 % vs 86 %); y un día de 31,1 °C secos
 * resultó ser el MISMO estrés térmico que uno de 28,7 °C húmedos. Por eso el
 * WBGT manda y la temperatura queda como contexto, no al revés.
 *
 * `weather` puede ser `null` — rodillo, piscina, o actividad anterior a que
 * se empezara a capturar clima. Eso NO es un error: es ausencia de dato, y
 * este componente sencillamente no pinta nada (`return null`), igual que
 * hace `SwimOpenWater`/`ActivityMap` cuando falta lo suyo.
 *
 * Es una actividad YA HECHA: el tono es descriptivo ("esto es lo que te
 * tocó"), nunca un consejo sobre si salir o no — esa frontera vive en
 * `lib/strava/weather-view.ts` y aquí no se reescribe ningún texto suyo.
 */
export function ActivityWeather({
  weather,
}: {
  weather: RegistroClimaActividad | null;
}) {
  if (!weather) return null;

  const { condicion, wbgt } = weather;
  const banda = bandaWbgt(wbgt.wbgtC);

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Thermometer
            className="size-4 text-[color:var(--color-fg-muted)]"
            aria-hidden
          />
          <h3 className="text-sm font-semibold text-[color:var(--color-fg)]">
            Clima
          </h3>
        </div>
        <Badge tone={toneDeBanda(banda.banda)}>{banda.etiqueta}</Badge>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-2xl font-semibold tabular-nums text-[color:var(--color-fg)]">
          {formatUnDecimal(wbgt.wbgtC)}
        </span>
        <span className="text-sm text-[color:var(--color-fg-muted)]">
          WBGT · {banda.descripcion}
        </span>
      </div>

      {/* Si el propio modelo avisa de que la cifra puede estar a más de un
          grado, se dice en pantalla — nunca se enseña un número limpio
          tapando esa incertidumbre. */}
      {wbgt.confianza === "baja" && wbgt.motivoConfianza && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-[color:var(--color-warning-text)]">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {wbgt.motivoConfianza}
        </p>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[color:var(--color-border-subtle)] pt-3">
        <div className="flex flex-col gap-1">
          <Thermometer
            className="size-4 text-[color:var(--color-fg-subtle)]"
            aria-hidden
          />
          <dd className="mt-0.5 text-base tabular-nums text-[color:var(--color-fg)]">
            {formatUnDecimal(condicion.temperaturaC)} °C
          </dd>
          <dt className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
            Temperatura
          </dt>
        </div>
        <div className="flex flex-col gap-1">
          <Droplets
            className="size-4 text-[color:var(--color-fg-subtle)]"
            aria-hidden
          />
          <dd className="mt-0.5 text-base tabular-nums text-[color:var(--color-fg)]">
            {Math.round(condicion.humedadPct)} %
          </dd>
          <dt className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
            Humedad
          </dt>
        </div>
        <div className="flex flex-col gap-1">
          <Wind
            className="size-4 text-[color:var(--color-fg-subtle)]"
            aria-hidden
          />
          <dd className="mt-0.5 text-base tabular-nums text-[color:var(--color-fg)]">
            {Math.round(condicion.vientoKmh)} km/h
          </dd>
          <dt className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
            Viento
          </dt>
        </div>
      </dl>

      {/* Atribución CC BY 4.0 — obligación de licencia, no adorno. Discreta
          pero presente, y el texto es el que exporta lib/meteo/open-meteo.ts:
          no se reescribe aquí. */}
      <p className="mt-3 text-[10px] text-[color:var(--color-fg-subtle)]">
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-dotted underline-offset-2 hover:text-[color:var(--color-fg-muted)]"
        >
          {ATRIBUCION_OPEN_METEO_ENLACE}
        </a>
      </p>
    </Card>
  );
}

/**
 * Un decimal, con COMA — igual criterio que `porcentajeEs` en
 * `app/(app)/zonas/max-hr-banner.tsx`: un "27.2" se lee a inglés en una app
 * que habla español.
 */
function formatUnDecimal(valor: number): string {
  return valor.toLocaleString("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/**
 * `BandaWbgt` → tono de `<Badge>`. Vive aquí y no en `weather-view.ts` porque
 * el tono de badge es un concepto de UI (`components/ui/badge.tsx`, que no
 * exporta su tipo `Tone`) — el módulo puro de clasificación no debe conocer
 * nada de badges ni de color. Sin anotar el tipo de retorno a propósito: TS
 * infiere la unión exacta de literales de abajo, que es subconjunto válido
 * del `Tone` que espera `<Badge tone=…>` sin tener que importarlo.
 */
function toneDeBanda(banda: BandaWbgt) {
  switch (banda) {
    case "bajo":
      return "info";
    case "moderado":
      return "success";
    case "alto":
      return "warning";
    case "muy-alto":
      return "offrange";
    case "extremo":
      return "danger";
  }
}
