"use client";

import { useState, useTransition } from "react";
import { Check, MapPin, Route } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { MapaBucle } from "@/components/rutas/mapa-bucle";
import { cn } from "@/lib/utils";
import type { Exigencia } from "@/lib/rutas/exigencia";
import type { TramoEncontrado } from "@/lib/rutas/osm/buscar";

import { buscarTramosCerca } from "./acciones-tramos";

type Estado =
  | { fase: "inicial" }
  | { fase: "ubicando" }
  | { fase: "buscando" }
  | { fase: "ok"; tramos: TramoEncontrado[] }
  /** Por aquí no hay zona calculada. NO es lo mismo que «no hay tramos». */
  | { fase: "sin-zona" }
  | { fase: "error"; motivo: string; reintentable: boolean };

function distancia(m: number): string {
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

export function BuscadorTramos({ exigencia }: { exigencia: Exigencia }) {
  const [estado, setEstado] = useState<Estado>({ fase: "inicial" });
  const [, startTransition] = useTransition();

  function buscar() {
    if (!("geolocation" in navigator)) {
      setEstado({
        fase: "error",
        motivo: "Este navegador no permite compartir tu ubicación.",
        reintentable: false,
      });
      return;
    }

    setEstado({ fase: "ubicando" });
    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        setEstado({ fase: "buscando" });
        startTransition(async () => {
          const r = await buscarTramosCerca({
            lat: posicion.coords.latitude,
            lon: posicion.coords.longitude,
            exigencia,
          });

          setEstado(
            r.estado === "ok"
              ? { fase: "ok", tramos: r.tramos }
              : r.estado === "sin-zona"
                ? { fase: "sin-zona" }
                : { fase: "error", motivo: r.motivo, reintentable: true },
          );
        });
      },
      () =>
        setEstado({
          fase: "error",
          motivo:
            "Sin tu ubicación no se pueden buscar tramos cerca. Actívala desde el icono de la barra de direcciones.",
          reintentable: false,
        }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  }

  const ocupado = estado.fase === "ubicando" || estado.fase === "buscando";
  const sirven = estado.fase === "ok" ? estado.tramos.filter((t) => t.sirve) : [];

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
        <p className="text-sm text-[color:var(--color-fg)]">
          <b>{exigencia.etiqueta}</b> necesitan un tramo de{" "}
          <b className="text-[color:var(--color-brand-text)]">{exigencia.largoM} m</b>{" "}
          {exigencia.pendiente.min < 0
            ? "llano y sin cruces"
            : `en cuesta del ${exigencia.pendiente.min} al ${exigencia.pendiente.max}%`}
          .
        </p>
      </section>

      <Button onClick={buscar} disabled={ocupado} variant="outline" className="min-h-11">
        <MapPin className="size-4" aria-hidden />
        {estado.fase === "ubicando"
          ? "Localizándote…"
          : estado.fase === "buscando"
            ? "Buscando…"
            : "Buscar tramos cerca"}
      </Button>

      {ocupado && (
        <div className="flex flex-col gap-3" aria-hidden>
          {Array.from({ length: 2 }, (_, i) => (
            <Skeleton key={i} className="h-[260px] w-full rounded-xl" />
          ))}
        </div>
      )}

      <div aria-live="polite" className="flex flex-col gap-3">
        {/* «No hemos mirado» y «no hay nada» son cosas distintas, y confundirlas
            haría creer al atleta que su barrio no tiene un solo tramo bueno. */}
        {estado.fase === "sin-zona" && (
          <EmptyState
            icon={<Route className="size-6" aria-hidden />}
            title="Por aquí todavía no hemos mirado"
            description="Los tramos se calculan zona a zona y la tuya aún no está hecha. Dile a tu entrenador dónde entrenas y la añadimos."
          />
        )}

        {estado.fase === "error" && (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 p-4">
            <p className="text-sm text-[color:var(--color-fg)]">{estado.motivo}</p>
            {estado.reintentable && (
              <Button variant="outline" size="sm" onClick={buscar} className="min-h-11">
                Reintentar
              </Button>
            )}
          </div>
        )}

        {estado.fase === "ok" &&
          (estado.tramos.length === 0 ? (
            <EmptyState
              icon={<Route className="size-6" aria-hidden />}
              title="Ningún tramo llega"
              description="Alrededor no hay ninguna calle o camino lo bastante largo y sin cruces para esta serie."
            />
          ) : (
            <>
              <p className="text-sm text-[color:var(--color-fg-muted)]">
                {sirven.length === 0
                  ? "Ninguno de los tramos de alrededor aguanta la serie entera."
                  : `${sirven.length} ${sirven.length === 1 ? "tramo aguanta" : "tramos aguantan"} la serie entera.`}
              </p>
              <ul className="flex flex-col gap-4">
                {estado.tramos.map((tramo) => (
                  <li key={tramo.id}>
                    <FichaTramo tramo={tramo} />
                  </li>
                ))}
              </ul>
            </>
          ))}
      </div>

      <p className="text-xs leading-relaxed text-[color:var(--color-fg-subtle)]">
        Trazado de{" "}
        <a
          className="underline decoration-dotted underline-offset-2"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>
        . Alturas: obra derivada de MDT05 CC-BY 4.0 scne.es.
      </p>
    </div>
  );
}

function FichaTramo({ tramo }: { tramo: TramoEncontrado }) {
  return (
    <article
      className={cn(
        "overflow-hidden rounded-xl border bg-[color:var(--color-surface)] shadow-sm",
        tramo.sirve
          ? "border-[color:var(--color-success)]/40"
          : "border-[color:var(--color-border)]",
      )}
    >
      <MapaBucle coords={tramo.coords.map((c) => [c.lat, c.lon])} />

      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-medium text-[color:var(--color-fg)]">
            {tramo.nombre ?? "Sin nombre en el mapa"}
          </h3>
          <span className="shrink-0 text-xs tabular-nums text-[color:var(--color-fg-muted)]">
            a {distancia(tramo.distanciaM)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={tramo.sirve ? "success" : "neutral"}>{tramo.largoM} m</Badge>
          {/* El desnivel ACUMULADO, no la pendiente entre las puntas: un
              sube-y-baja tiene pendiente neta cero y arruina la serie igual. */}
          {tramo.desnivelPorKm !== null && (
            <Badge tone="neutral">{tramo.desnivelPorKm} m/km de subida</Badge>
          )}
          {tramo.superficie && <Badge tone="neutral">{tramo.superficie}</Badge>}
          {tramo.sirve && (
            <span className="inline-flex items-center gap-1 text-xs text-[color:var(--color-success-text)]">
              <Check className="size-3.5" aria-hidden />
              Aguanta la serie
            </span>
          )}
        </div>

        {tramo.motivo && (
          <p className="text-xs text-[color:var(--color-fg-subtle)]">{tramo.motivo}</p>
        )}
      </div>
    </article>
  );
}
