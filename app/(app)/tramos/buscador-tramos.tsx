"use client";

import { useState, useTransition } from "react";
import { Check, ExternalLink, MapPin, Route } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CardSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Exigencia } from "@/lib/rutas/exigencia";
import type { TipoActividad, Tramo } from "@/lib/rutas/segmentos";

import { buscarTramosCerca } from "./actions";

const RADIO_M = 5_000;

type Estado =
  | { fase: "inicial" }
  | { fase: "ubicando" }
  | { fase: "buscando" }
  | { fase: "ok"; tramos: Tramo[]; tope: boolean }
  | { fase: "sin-strava" }
  | { fase: "error"; motivo: string; reintentable: boolean };

function distancia(m: number): string {
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

export function BuscadorTramos({
  exigencia,
  tipo,
  tituloSesion,
}: {
  exigencia: Exigencia;
  tipo: TipoActividad;
  tituloSesion: string;
}) {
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
            radioM: RADIO_M,
            tipo,
            exigencia,
          });

          setEstado(
            r.estado === "ok"
              ? { fase: "ok", tramos: r.tramos, tope: r.tope }
              : r.estado === "sin-strava"
                ? { fase: "sin-strava" }
                : { fase: "error", motivo: r.motivo, reintentable: true },
          );
        });
      },
      () =>
        setEstado({
          fase: "error",
          motivo:
            "Sin tu ubicación no se puede buscar cerca. Actívala desde el icono de la barra de direcciones.",
          reintentable: false,
        }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  }

  const ocupado = estado.fase === "ubicando" || estado.fase === "buscando";
  const sirven = estado.fase === "ok" ? estado.tramos.filter((t) => t.sirve) : [];

  return (
    <div className="flex flex-col gap-5">
      {/* La traducción, a la vista. El atleta tiene que poder comprobar de un
          vistazo que 6×3' en Z4 son ~800 m: si el número está mal, que lo vea
          él antes de plantarse en la calle. */}
      <section className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
        <p className="text-xs uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          {tituloSesion}
        </p>
        <p className="mt-1 text-sm text-[color:var(--color-fg)]">
          <b>{exigencia.etiqueta}</b> necesitan un tramo de{" "}
          <b className="text-[color:var(--color-brand-text)]">
            {exigencia.largoM} m
          </b>{" "}
          {exigencia.pendiente.min < 0
            ? "en llano"
            : `en cuesta del ${exigencia.pendiente.min} al ${exigencia.pendiente.max}%`}
          .
        </p>
        {exigencia.origen === "tiempo" && (
          <p className="mt-1 text-xs text-[color:var(--color-fg-muted)]">
            Calculado con tu ritmo en {exigencia.zona}.
          </p>
        )}
      </section>

      <Button onClick={buscar} disabled={ocupado} className="min-h-11">
        <MapPin className="size-4" aria-hidden />
        {estado.fase === "ubicando"
          ? "Localizándote…"
          : estado.fase === "buscando"
            ? "Buscando tramos…"
            : "Buscar tramos cerca"}
      </Button>

      {ocupado && (
        <div className="flex flex-col gap-3" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <CardSkeleton key={i} rows={1} />
          ))}
        </div>
      )}

      <div aria-live="polite" className="flex flex-col gap-3">
        {estado.fase === "sin-strava" && (
          <EmptyState
            icon={<Route className="size-6" aria-hidden />}
            title="Necesitas Strava vinculado"
            description="Los tramos salen de los segmentos de Strava. Vincula tu cuenta desde Ajustes para verlos."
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
              title="Sin tramos a 5 km"
              description="Strava no tiene segmentos registrados por aquí para esta actividad."
            />
          ) : (
            <>
              <p className="text-sm text-[color:var(--color-fg-muted)]">
                {sirven.length === 0
                  ? "Ninguno de los tramos de alrededor aguanta la serie entera."
                  : `${sirven.length} ${sirven.length === 1 ? "tramo aguanta" : "tramos aguantan"} la serie entera.`}
              </p>

              <ul className="flex flex-col gap-3">
                {estado.tramos.map((tramo) => (
                  <li key={tramo.id}>
                    <FichaTramo tramo={tramo} />
                  </li>
                ))}
              </ul>

              {estado.tope && (
                // Silenciar el tope haría creer que eso es todo lo que hay.
                <p className="text-xs text-[color:var(--color-fg-subtle)]">
                  Strava devuelve un máximo de 10 segmentos por consulta, así que puede
                  haber más tramos buenos que no salen aquí.
                </p>
              )}
            </>
          ))}
      </div>

      <p className="text-xs leading-relaxed text-[color:var(--color-fg-subtle)]">
        Tramos y pendientes, de los segmentos de Strava. Tu ubicación no se guarda.
      </p>
    </div>
  );
}

function FichaTramo({ tramo }: { tramo: Tramo }) {
  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-xl border p-3.5 pl-5 shadow-sm",
        "bg-[color:var(--color-surface)] transition-colors duration-200",
        tramo.sirve
          ? "border-[color:var(--color-success)]/40"
          : "border-[color:var(--color-border)]",
      )}
    >
      <span
        className="absolute inset-y-0 left-0 w-1"
        style={{
          backgroundColor: tramo.sirve
            ? "var(--color-success)"
            : "var(--color-border)",
        }}
        aria-hidden
      />

      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium text-[color:var(--color-fg)]">{tramo.nombre}</h3>
        <span className="shrink-0 text-xs tabular-nums text-[color:var(--color-fg-muted)]">
          a {distancia(tramo.distanciaM)}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Badge tone={tramo.sirve ? "success" : "neutral"}>
          {tramo.largoM} m · {tramo.pendienteMedia}%
        </Badge>
        {tramo.sirve && (
          <span className="inline-flex items-center gap-1 text-xs text-[color:var(--color-success-text)]">
            <Check className="size-3.5" aria-hidden />
            Aguanta la serie
          </span>
        )}
      </div>

      {tramo.motivo && (
        <p className="mt-2 text-xs text-[color:var(--color-fg-subtle)]">{tramo.motivo}</p>
      )}

      <a
        href={`https://www.strava.com/segments/${tramo.id}`}
        target="_blank"
        rel="noreferrer"
        aria-label={`Ver ${tramo.nombre} en Strava (abre en otra pestaña)`}
        className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--color-brand)]"
      />
      <p
        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[color:var(--color-brand-text)]"
        aria-hidden
      >
        Ver en Strava
        <ExternalLink className="size-3 shrink-0" />
      </p>
    </article>
  );
}
