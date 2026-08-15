"use client";

import { useState, useTransition } from "react";
import { MapPin, Mountain, Route, Wind } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { MapaBucle } from "@/components/rutas/mapa-bucle";
import type { Bucle } from "@/lib/rutas/bucles";
import type { DistanciaObjetivo } from "@/lib/rutas/distancia-sesion";
import type { TipoActividad } from "@/lib/rutas/bucles";
import type { VientoEnRuta } from "@/lib/rutas/viento";

import { buscarRutasCerca } from "./acciones-rutas";
import { describirViento } from "./viento-texto";

type Estado =
  | { fase: "inicial" }
  | { fase: "ubicando" }
  | { fase: "buscando" }
  | { fase: "ok"; bucles: Bucle[]; viento: VientoEnRuta | null }
  | { fase: "error"; motivo: string; reintentable: boolean };

function km(m: number): string {
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

/**
 * Los cuatro rumbos que genera `bucles.ts`, en palabras. Si allí se cambian,
 * aquí hay que seguirlos: al pasar de seis rumbos a cuatro, el este y el oeste
 * se quedaron sin etiqueta y salían como «rumbo 90°».
 */
const RUMBO_A_TEXTO: Record<number, string> = {
  0: "hacia el norte",
  90: "hacia el este",
  180: "hacia el sur",
  270: "hacia el oeste",
};

function haciaDonde(rumbo: number): string {
  return RUMBO_A_TEXTO[rumbo] ?? `rumbo ${rumbo}°`;
}

export function BuscadorRutas({
  objetivo,
  tipo,
}: {
  objetivo: DistanciaObjetivo;
  tipo: TipoActividad;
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
          const r = await buscarRutasCerca({
            lat: posicion.coords.latitude,
            lon: posicion.coords.longitude,
            objetivoM: objetivo.metros,
            tipo,
          });

          setEstado(
            r.estado === "ok"
              ? { fase: "ok", bucles: r.bucles, viento: r.viento }
              : { fase: "error", motivo: r.motivo, reintentable: true },
          );
        });
      },
      () =>
        setEstado({
          fase: "error",
          motivo:
            "Sin tu ubicación no se pueden trazar rutas desde donde estás. Actívala desde el icono de la barra de direcciones.",
          reintentable: false,
        }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  }

  const ocupado = estado.fase === "ubicando" || estado.fase === "buscando";

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
        <p className="text-sm text-[color:var(--color-fg)]">
          Tu sesión de hoy son{" "}
          <b className="text-[color:var(--color-brand-text)]">{km(objetivo.metros)}</b>.
          Estas rutas salen y terminan donde estés.
        </p>
        {objetivo.origen === "tiempo" && (
          <p className="mt-1 text-xs text-[color:var(--color-fg-muted)]">
            Calculado con tus ritmos por zona, descansos incluidos.
          </p>
        )}
        {objetivo.segundosSinConvertir > 0 && (
          // Callar esto haría creer que la cifra es la sesión entera.
          <p className="mt-1 text-xs text-[color:var(--color-fg-subtle)]">
            Faltan {Math.round(objetivo.segundosSinConvertir / 60)} min de la sesión que no
            se han podido pasar a metros, así que la ruta se queda algo corta.
          </p>
        )}
      </section>

      <Button onClick={buscar} disabled={ocupado} className="min-h-11">
        <MapPin className="size-4" aria-hidden />
        {estado.fase === "ubicando"
          ? "Localizándote…"
          : estado.fase === "buscando"
            ? "Trazando rutas…"
            : "Buscar rutas desde aquí"}
      </Button>

      {ocupado && (
        <div className="flex flex-col gap-3" aria-hidden>
          {Array.from({ length: 2 }, (_, i) => (
            <Skeleton key={i} className="h-[280px] w-full rounded-xl" />
          ))}
        </div>
      )}

      <div aria-live="polite" className="flex flex-col gap-3">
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
          (estado.bucles.length === 0 ? (
            <EmptyState
              icon={<Route className="size-6" aria-hidden />}
              title="No se ha podido trazar ninguna"
              description="Puede que no haya suficientes calles o caminos alrededor. Prueba desde otro sitio."
            />
          ) : (
            <>
              <ResumenVientoBanner viento={estado.viento} rumboSalida={estado.bucles[0].rumbo} />
              <ul className="flex flex-col gap-4">
                {estado.bucles.map((bucle) => (
                  <li key={bucle.id}>
                    <FichaBucle bucle={bucle} objetivoM={objetivo.metros} />
                  </li>
                ))}
              </ul>
            </>
          ))}
      </div>

      <p className="text-xs leading-relaxed text-[color:var(--color-fg-subtle)]">
        Rutas trazadas con BRouter sobre datos de{" "}
        <a
          className="underline decoration-dotted underline-offset-2"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>
        . Tu ubicación no se guarda.
      </p>
    </div>
  );
}

/**
 * El aviso de viento, justo encima de la lista de rutas.
 *
 * `describirViento` ya decide si hay algo que decir (viento por debajo del
 * umbral de doctrina, o sin dato → no se pinta nada: silencio es mejor que
 * ruido). Cuando sí hay algo, se cuenta con las palabras del atleta —de
 * dónde viene y cuánto sopla— y, si la primera ruta sale de cara, por qué eso
 * es justo lo que conviene.
 */
function ResumenVientoBanner({
  viento,
  rumboSalida,
}: {
  viento: VientoEnRuta | null;
  rumboSalida: number;
}) {
  const resumen = describirViento(viento, rumboSalida);
  if (!resumen) return null;

  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3">
      <Wind className="mt-0.5 size-4 shrink-0 text-[color:var(--color-fg-muted)]" aria-hidden />
      <div>
        <p className="text-sm text-[color:var(--color-fg)]">{resumen.frase}</p>
        {resumen.explicacionSalida && (
          <p className="mt-0.5 text-xs text-[color:var(--color-fg-muted)]">
            {resumen.explicacionSalida}
          </p>
        )}
      </div>
    </div>
  );
}

function FichaBucle({ bucle, objetivoM }: { bucle: Bucle; objetivoM: number }) {
  const desvioM = bucle.largoM - objetivoM;
  // ±5% es margen de andar por casa: nadie corre 8 km exactos.
  const ajusta = Math.abs(bucle.desvioPct) <= 5;

  return (
    <article className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-sm">
      <MapaBucle coords={bucle.coords} />

      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-semibold tabular-nums text-[color:var(--color-fg)]">
            {km(bucle.largoM)}
          </p>
          <span className="text-xs text-[color:var(--color-fg-muted)]">
            {haciaDonde(bucle.rumbo)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={ajusta ? "success" : "neutral"}>
            {desvioM === 0
              ? "Justo lo que pide"
              : `${desvioM > 0 ? "+" : "−"}${Math.abs(Math.round(desvioM))} m`}
          </Badge>
          <Badge tone="neutral">
            <Mountain className="mr-1 inline size-3" aria-hidden />
            {bucle.desnivelM} m de desnivel
          </Badge>
        </div>
      </div>
    </article>
  );
}
