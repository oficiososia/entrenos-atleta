"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MapPin } from "lucide-react";
import { Icon } from "@/components/ui/icon";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Deck, Prose } from "@/components/layout/layouts";
import { MapaBucle } from "@/components/rutas/mapa-bucle";
import { EsqueletoFichaMapa } from "@/components/rutas/esqueleto-ficha-mapa";
import { cn } from "@/lib/utils";
import type { Exigencia } from "@/lib/rutas/exigencia";
import type { TramoEncontrado } from "@/lib/rutas/osm/zonas";
import { formatDistance } from "@/lib/actividades/format";

import { buscarTramosCerca } from "./acciones-tramos";

type Estado =
  | { fase: "inicial" }
  | { fase: "ubicando" }
  | { fase: "buscando" }
  | { fase: "ok"; tramos: TramoEncontrado[] }
  /**
   * La zona se está calculando en el servidor (la primera vez que alguien la
   * pide tarda un minuto o dos). NO es «no hay tramos»: se vuelve a preguntar.
   */
  | { fase: "calculando"; desde: number }
  /** Fuera de España: sin el MDT05 no hay desnivel con el que juzgar un tramo. */
  | { fase: "sin-cobertura" }
  | { fase: "error"; motivo: string; reintentable: boolean };

/** Cada cuánto se vuelve a preguntar mientras la zona se calcula. */
const CADA_MS = 8_000;
/** Pasado esto se deja de preguntar: el cálculo en el servidor muere a los 5 min. */
const TOPE_ESPERA_MS = 330_000;

export function BuscadorTramos({
  exigencia,
  deporte = null,
}: {
  exigencia: Exigencia;
  deporte?: "carrera" | "bici" | null;
}) {
  const [estado, setEstado] = useState<Estado>({ fase: "inicial" });
  const [, startTransition] = useTransition();
  const posicion = useRef<{ lat: number; lon: number } | null>(null);

  function consultar(desde: number) {
    const p = posicion.current;
    if (!p) return;
    startTransition(async () => {
      const r = await buscarTramosCerca({ lat: p.lat, lon: p.lon, exigencia });
      setEstado(
        r.estado === "ok"
          ? { fase: "ok", tramos: r.tramos }
          : r.estado === "calculando"
            ? Date.now() - desde > TOPE_ESPERA_MS
              ? {
                  fase: "error",
                  motivo: "Tu zona está tardando más de lo normal en calcularse. Vuelve en un rato.",
                  reintentable: true,
                }
              : { fase: "calculando", desde }
            : r.estado === "sin-cobertura"
              ? { fase: "sin-cobertura" }
              : { fase: "error", motivo: r.motivo, reintentable: true },
      );
    });
  }

  // Mientras se calcula, se pregunta cada pocos segundos. El efecto se rearma
  // con cada respuesta «calculando» y se cancela al salir de la pantalla.
  useEffect(() => {
    if (estado.fase !== "calculando") return;
    const t = setTimeout(() => consultar(estado.desde), CADA_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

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
      (p) => {
        posicion.current = { lat: p.coords.latitude, lon: p.coords.longitude };
        setEstado({ fase: "buscando" });
        consultar(Date.now());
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
      {/* Mismo criterio que en el buscador de rutas: el texto va en `<Prose>`,
          que no acota nada por debajo de 1024px —el móvil y la tablet quedan
          igual— y a partir de ahí impide que esta frase se estire a los 1136px
          de `<Page>`, que son ~167 caracteres a `text-sm`. */}
      <Prose>
        <section className="vidrio p-4 sm:p-5">
          <p className="text-sm text-[color:var(--color-fg)]">
            <b>{exigencia.etiqueta}</b> {exigencia.repeticiones > 1 ? "necesitan" : "necesita"} un tramo de{" "}
            <b className="text-[color:var(--color-brand-text)]">{formatDistance(exigencia.largoM)}</b>{" "}
            {exigencia.pendiente == null
              ? "sin cruces, en cualquier terreno"
              : exigencia.pendiente.min < 0
                ? "llano y sin cruces"
                : `en cuesta del ${exigencia.pendiente.min} al ${exigencia.pendiente.max}%`}
            .
          </p>
          {deporte === "bici" && (
            // Los tramos salen de la red de a pie y de bici (`lib/rutas/osm/vias.ts`):
            // sin carreteras, que es donde están casi todos los puertos.
            <p className="mt-1 text-xs text-[color:var(--color-fg-muted)]">
              Se buscan en caminos, carriles bici y calles tranquilas a unos 3 km de ti. Las carreteras no
              entran, así que un puerto de carretera no saldrá aquí.
            </p>
          )}
        </section>
      </Prose>

      {/* Sin `min-h-11`: `Button` ya da los 44px táctiles por debajo de 640 y
          recupera densidad con su `lg:h-9`, que es justo lo que ese `min-h-11`
          anulaba. Y `sm:self-start` para que en un monitor no sea un botón de
          1136px de ancho. */}
      <Button
        onClick={buscar}
        disabled={ocupado || estado.fase === "calculando"}
        variant="outline"
        size="grande"
        className="sm:w-auto sm:self-start"
      >
        <MapPin className="size-5" aria-hidden />
        {estado.fase === "ubicando"
          ? "Localizándote…"
          : estado.fase === "buscando"
            ? "Buscando…"
            : "Buscar tramos cerca"}
      </Button>

      {/* El hueco reservado medía 260px para una ficha de ~310 y en columna
          única; ahora tiene la forma de la ficha y va en la misma rejilla, así
          que al llegar los tramos no salta ni de alto ni de reparto. */}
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
        {/* «Calculando» y «no hay nada» son cosas distintas, y confundirlas
            haría creer al atleta que su barrio no tiene un solo tramo bueno. */}
        {estado.fase === "calculando" && (
          <EmptyState
            className="vidrio rounded-[var(--radius-tarjeta)] border-[color:var(--vidrio-borde)]"
            icon={<Icon name="distancia" className="size-6" aria-hidden />}
            title="Calculando los tramos de tu zona"
            description="Es la primera vez que alguien busca por aquí: se miden las calles y su desnivel. Tarda un minuto o dos; si te vas, al volver ya estarán."
          />
        )}

        {estado.fase === "sin-cobertura" && (
          <EmptyState
            className="vidrio rounded-[var(--radius-tarjeta)] border-[color:var(--vidrio-borde)]"
            icon={<Icon name="distancia" className="size-6" aria-hidden />}
            title="Los tramos solo están en España"
            description="El desnivel sale del modelo del terreno del IGN, que solo cubre España. Las rutas y las instalaciones sí funcionan aquí."
          />
        )}

        {estado.fase === "error" && (
          <Prose>
            <div className="flex flex-col items-start gap-3 rounded-[var(--radius-tarjeta)] border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 p-4">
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
          (estado.tramos.length === 0 ? (
            <EmptyState
              className="vidrio rounded-[var(--radius-tarjeta)] border-[color:var(--vidrio-borde)]"
              icon={<Icon name="distancia" className="size-6" aria-hidden />}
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
              {/* Tarjetas iguales —mapa, nombre, insignias—: van a `<Deck>`,
                  igual que las rutas de arriba. El `<ul className="contents">`
                  conserva la lista para el lector de pantalla haciendo
                  desaparecer solo su caja, y el `mb-1 last:mb-0 sm:mb-0`
                  devuelve por debajo de 640px los 4px que separan el `gap-4`
                  que había del `gap` de 12 que trae `<Deck>`: el móvil no se
                  mueve un píxel. */}
              <Deck>
                <ul className="contents">
                  {estado.tramos.map((tramo) => (
                    <li key={tramo.id} className="mb-1 last:mb-0 sm:mb-0">
                      <FichaTramo tramo={tramo} />
                    </li>
                  ))}
                </ul>
              </Deck>
            </>
          ))}
      </div>

      <Prose>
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
      </Prose>
    </div>
  );
}

function FichaTramo({ tramo }: { tramo: TramoEncontrado }) {
  return (
    <article
      className={cn("vidrio h-full overflow-hidden", tramo.sirve && "border-[color:var(--color-success)]/40")}
    >
      <MapaBucle coords={tramo.coords.map((c) => [c.lat, c.lon])} />

      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-medium text-[color:var(--color-fg)]">
            {tramo.nombre ?? "Sin nombre en el mapa"}
          </h3>
          <span className="shrink-0 text-xs text-[color:var(--color-fg-muted)]">
            a {formatDistance(tramo.distanciaM)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={tramo.sirve ? "success" : "neutral"}>{tramo.largoM} m</Badge>
          {/* El desnivel ACUMULADO, no la pendiente entre las puntas: un
              sube-y-baja tiene pendiente neta cero y arruina la serie igual. */}
          <Badge tone="neutral">{tramo.desnivelPorKm} m/km de subida</Badge>
          {tramo.superficie && <Badge tone="neutral">{tramo.superficie}</Badge>}
          {tramo.sirve && (
            <span className="inline-flex items-center gap-1 text-xs text-[color:var(--color-success-text)]">
              <Icon name="hecho" className="size-3.5" aria-hidden />
              Aguanta la serie
            </span>
          )}
        </div>

        {tramo.subeHacia && (
          <p className="text-xs text-[color:var(--color-fg-muted)]">
            Sube {tramo.subeHacia}, al {Math.abs(tramo.pendienteMediaPct)}% de media.
          </p>
        )}

        {tramo.motivo && (
          <p className="text-xs text-[color:var(--color-fg-subtle)]">{tramo.motivo}</p>
        )}
      </div>
    </article>
  );
}
