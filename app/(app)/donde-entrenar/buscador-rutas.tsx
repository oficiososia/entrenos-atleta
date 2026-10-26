"use client";

import { useState, useTransition } from "react";
import { MapPin, Mountain, Route, Wind } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Deck, Prose } from "@/components/layout/layouts";
import { MapaBucle } from "@/components/rutas/mapa-bucle";
import { EsqueletoFichaMapa } from "@/components/rutas/esqueleto-ficha-mapa";
import type { Bucle } from "@/lib/rutas/bucles";
import type { DistanciaObjetivo } from "@/lib/rutas/distancia-sesion";
import { BUCLE_MAX_M, BUCLE_MIN_M, vueltasPara, type TipoActividad } from "@/lib/rutas/bucles";
import type { VientoEnRuta } from "@/lib/rutas/viento";
import { formatDistance } from "@/lib/actividades/format";

import { buscarRutasCerca } from "./acciones-rutas";
import { describirViento } from "./viento-texto";

type Estado =
  | { fase: "inicial" }
  | { fase: "ubicando" }
  | { fase: "buscando" }
  | { fase: "ok"; bucles: Bucle[]; viento: VientoEnRuta | null }
  | { fase: "error"; motivo: string; reintentable: boolean };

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
  deHoy = true,
}: {
  objetivo: DistanciaObjetivo;
  tipo: TipoActividad;
  /** `false` cuando la distancia sale del buscador libre y no de la sesión. */
  deHoy?: boolean;
}) {
  const [estado, setEstado] = useState<Estado>({ fase: "inicial" });
  const [, startTransition] = useTransition();
  // Más de lo que traza el motor (una salida larga en bici) se hace en vueltas
  // a un bucle más corto, que siempre vuelve a la salida.
  const { vueltas, bucleM } = vueltasPara(objetivo.metros);
  const demasiadoCorta = objetivo.metros < BUCLE_MIN_M;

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
            objetivoM: bucleM,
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
      {/* Todo lo que es TEXTO va en `<Prose>`: el contrato no admite una línea
          por encima de 90 caracteres, y sin tope este párrafo mediría 1136px a
          1440 de ventana, o sea ~167 caracteres a `text-sm`. `<Prose>` no
          acota nada por debajo de 1024px, así que en el móvil y en la tablet
          esta caja sigue midiendo exactamente lo que medía. Y no se centra a sí
          mismo a propósito: deja libre lo que queda a su derecha. */}
      <Prose>
        <section className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
          <p className="text-sm text-[color:var(--color-fg)]">
            {deHoy ? "Tu sesión de hoy son" : "Son"}{" "}
            <b className="text-[color:var(--color-brand-text)]">{formatDistance(objetivo.metros)}</b>.{" "}
            {demasiadoCorta
              ? "Es muy poco para trazar una ruta en bucle."
              : vueltas > 1
                ? `Las rutas en bucle llegan hasta ${formatDistance(BUCLE_MAX_M)}: estas miden ${formatDistance(bucleM)}, para darles ${vueltas} vueltas, y salen y terminan donde estés.`
                : "Estas rutas salen y terminan donde estés."}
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
      </Prose>

      {/* Fuera el `min-h-11`. `Button` ya mide 44px de alto por debajo de 640
          (`h-11` en los cuatro tamaños) y baja a 36 a partir de ahí con su
          `lg:h-9`; el `min-h-11` de encima anulaba justo esa segunda mitad y
          dejaba en escritorio un botón de 44px de alto y 1136 de ancho. El
          `sm:self-start` es la otra mitad del mismo problema: en una columna
          flex el botón se estira a todo lo ancho, que en el móvil es lo que se
          quiere y en un monitor es una diana absurda. */}
      {!demasiadoCorta && (
        <Button onClick={buscar} disabled={ocupado} className="sm:self-start">
          <MapPin className="size-4" aria-hidden />
          {estado.fase === "ubicando"
            ? "Localizándote…"
            : estado.fase === "buscando"
              ? "Trazando rutas…"
              : "Buscar rutas desde aquí"}
        </Button>
      )}

      {/* El hueco reservado tiene ahora la forma de la ficha —mapa incluido— y
          va en la MISMA rejilla que los resultados. Antes eran dos rectángulos
          de 280px en columna para unas fichas de ~310px que además iban a salir
          en dos o tres columnas: el contenido saltaba dos veces, de alto y de
          reparto. Ver `esqueleto-ficha-mapa.tsx`. */}
      {ocupado && (
        <div aria-hidden>
          <Deck>
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="mb-1 last:mb-0 sm:mb-0">
                <EsqueletoFichaMapa />
              </div>
            ))}
          </Deck>
        </div>
      )}

      <div aria-live="polite" className="flex flex-col gap-3">
        {estado.fase === "error" && (
          <Prose>
            <div className="flex flex-col items-start gap-3 rounded-xl border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 p-4">
              <p className="text-sm text-[color:var(--color-fg)]">{estado.motivo}</p>
              {estado.reintentable && (
                <Button variant="outline" size="sm" onClick={buscar}>
                  Reintentar
                </Button>
              )}
            </div>
          </Prose>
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
              {/* Las rutas son tarjetas IGUALES —mapa, distancia, dos
                  insignias—, que es la definición literal de lo que `<Deck>`
                  reparte: 1 columna en el móvil, 2 desde 640 y hasta 3 en un
                  monitor. En columna única a 1440 cada ficha medía 1136px de
                  ancho para un mapa de 220 de alto, y ahí el bucle se quedaba
                  perdido en el centro entre teselas vacías.

                  EL `contents` DEL `<ul>` no es un truco de estilo: hace
                  desaparecer la CAJA de la lista sin desaparecer la lista, así
                  que los `<li>` pasan a ser casillas de la rejilla y un lector
                  de pantalla sigue anunciando «lista de N elementos». Sin él
                  habría que elegir entre la rejilla y la semántica.

                  Y EL `mb-1 last:mb-0` ES LA INVARIANTE DEL MÓVIL: esta lista
                  iba con `gap-4` (16px) y el hueco base de `<Deck>` son 12,
                  porque las primitivas no aceptan el hueco por parámetro. Los
                  4px que faltan se ponen aquí y solo por debajo de 640 —el
                  último no lo lleva, o el hueco con el pie de página también
                  cambiaría—: 12 + 4 = 16 y el teléfono no se mueve. */}
              <Deck>
                <ul className="contents">
                  {estado.bucles.map((bucle) => (
                    <li key={bucle.id} className="mb-1 last:mb-0 sm:mb-0">
                      <FichaBucle bucle={bucle} objetivoM={bucleM} vueltas={vueltas} />
                    </li>
                  ))}
                </ul>
              </Deck>
            </>
          ))}
      </div>

      <Prose>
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
      </Prose>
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

  // `<Prose>` por lo mismo que el resto del texto de la pantalla: la frase del
  // viento pasa de los 90 caracteres en cuanto se suelta a ancho de `<Page>`.
  return (
    <Prose>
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
    </Prose>
  );
}

function FichaBucle({ bucle, objetivoM, vueltas }: { bucle: Bucle; objetivoM: number; vueltas: number }) {
  const desvioM = bucle.largoM - objetivoM;
  // ±5% es margen de andar por casa: nadie corre 8 km exactos.
  const ajusta = Math.abs(bucle.desvioPct) <= 5;

  return (
    <article className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] ">
      <MapaBucle coords={bucle.coords} />

      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-semibold tabular-nums text-[color:var(--color-fg)]">
            {formatDistance(bucle.largoM)}
            {vueltas > 1 && (
              <span className="ml-1.5 text-sm font-normal text-[color:var(--color-fg-muted)]">× {vueltas}</span>
            )}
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
