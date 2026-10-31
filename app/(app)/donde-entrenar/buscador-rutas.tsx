"use client";

import { useState, useTransition } from "react";
import { MapPin, Mountain, Wind } from "lucide-react";
import { Icon } from "@/components/ui/icon";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Deck, Prose } from "@/components/layout/layouts";
import { MapaBucle } from "@/components/rutas/mapa-bucle";
import { EsqueletoFichaMapa } from "@/components/rutas/esqueleto-ficha-mapa";
import type { Bucle } from "@/lib/rutas/bucles";
import type { DistanciaObjetivo } from "@/lib/rutas/distancia-sesion";
import { BUCLE_MAX_M, BUCLE_MIN_M, type TipoActividad } from "@/lib/rutas/bucles";
import type { RutaAlPuerto } from "@/lib/rutas/puertos";
import type { VientoEnRuta } from "@/lib/rutas/viento";
import { formatDistance } from "@/lib/actividades/format";

import { buscarRutasAPuertosCerca } from "./acciones-puertos";
import { buscarRutasCerca } from "./acciones-rutas";
import { describirViento } from "./viento-texto";

type Estado =
  | { fase: "inicial" }
  | { fase: "ubicando" }
  | { fase: "buscando" }
  | { fase: "ok"; bucles: Bucle[]; viento: VientoEnRuta | null }
  | { fase: "error"; motivo: string; reintentable: boolean };

/** Las rutas a puertos van aparte: llegan DESPUÉS del círculo (ver `buscar`). */
type EstadoPuertos =
  | { fase: "nada" }
  | { fase: "buscando" }
  | { fase: "ok"; rutas: RutaAlPuerto[] }
  | { fase: "ninguno"; motivo: string }
  | { fase: "error"; motivo: string };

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
  puerto = null,
}: {
  /** `null` solo cuando se sube un puerto con nombre sin decir la distancia. */
  objetivo: DistanciaObjetivo | null;
  tipo: TipoActividad;
  /** `false` cuando la distancia sale del buscador libre y no de la sesión. */
  deHoy?: boolean;
  /** Salida en bici a un puerto («subir la Morcuera», «80 km con puerto»). */
  puerto?: { nombre: string | null } | null;
}) {
  const [estado, setEstado] = useState<Estado>({ fase: "inicial" });
  const [puertos, setPuertos] = useState<EstadoPuertos>({ fase: "nada" });
  const [, startTransition] = useTransition();

  const bici = tipo === "riding";
  // Con puerto pedido solo se buscan puertos; sin él, el círculo y, en bici,
  // debajo, los puertos que cuadran con la misma distancia.
  const soloPuertos = bici && puerto != null;
  const metros = objetivo?.metros ?? null;
  const demasiadoCorta = metros != null && metros < BUCLE_MIN_M;
  const demasiadoLarga = metros != null && metros > BUCLE_MAX_M[tipo];
  const sePuede = !demasiadoCorta && !demasiadoLarga && (metros != null || Boolean(puerto?.nombre));

  function pedirPuertos(lat: number, lon: number, max: number) {
    setPuertos({ fase: "buscando" });
    return buscarRutasAPuertosCerca({
      lat,
      lon,
      objetivoM: metros,
      nombre: soloPuertos ? (puerto?.nombre ?? null) : null,
      max,
    }).then((r) =>
      setPuertos(
        r.estado === "ok"
          ? { fase: "ok", rutas: r.rutas }
          : r.estado === "ninguno"
            ? { fase: "ninguno", motivo: r.motivo }
            : { fase: "error", motivo: r.motivo },
      ),
    );
  }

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
    setPuertos({ fase: "nada" });
    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        const { latitude: lat, longitude: lon } = posicion.coords;
        setEstado({ fase: "buscando" });
        startTransition(async () => {
          if (soloPuertos) {
            setEstado({ fase: "ok", bucles: [], viento: null });
            await pedirPuertos(lat, lon, 3);
            return;
          }
          if (metros == null) return;

          const r = await buscarRutasCerca({ lat, lon, objetivoM: metros, tipo });
          setEstado(
            r.estado === "ok"
              ? { fase: "ok", bucles: r.bucles, viento: r.viento }
              : { fase: "error", motivo: r.motivo, reintentable: true },
          );
          // DESPUÉS del círculo y no a la vez: BRouter público mata rutas
          // largas cuando le llegan muchas juntas (ver `enTandas`), y así el
          // círculo sale antes y los puertos se suman debajo.
          if (bici) await pedirPuertos(lat, lon, 2);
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

  const ocupado = estado.fase === "ubicando" || estado.fase === "buscando" || puertos.fase === "buscando";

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
            {soloPuertos && puerto?.nombre ? (
              <>
                Subir <b className="text-[color:var(--color-brand-text)]">{puerto.nombre}</b>
                {metros != null && <> en unos {formatDistance(metros)}</>}, saliendo y volviendo a donde estés.
              </>
            ) : metros != null ? (
              <>
                {deHoy ? "Tu sesión de hoy son" : "Son"}{" "}
                <b className="text-[color:var(--color-brand-text)]">{formatDistance(metros)}</b>.{" "}
                {demasiadoCorta
                  ? "Es muy poco para trazar una ruta en bucle."
                  : demasiadoLarga
                    ? `Las rutas en bucle llegan hasta ${formatDistance(BUCLE_MAX_M[tipo])}.`
                    : soloPuertos
                      ? "Puertos en carretera a esa distancia, saliendo y volviendo a donde estés."
                      : "Estas rutas salen y terminan donde estés."}
              </>
            ) : null}
          </p>
          {objetivo?.origen === "tiempo" && (
            <p className="mt-1 text-xs text-[color:var(--color-fg-muted)]">
              Calculado con tus ritmos por zona, descansos incluidos.
            </p>
          )}
          {objetivo != null && objetivo.segundosSinConvertir > 0 && (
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
      {sePuede && (
        <Button onClick={buscar} disabled={ocupado} className="sm:self-start">
          <MapPin className="size-4" aria-hidden />
          {estado.fase === "ubicando"
            ? "Localizándote…"
            : ocupado
              ? "Trazando rutas…"
              : "Buscar rutas desde aquí"}
        </Button>
      )}

      {/* El hueco reservado tiene ahora la forma de la ficha —mapa incluido— y
          va en la MISMA rejilla que los resultados. Ver `esqueleto-ficha-mapa.tsx`. */}
      {(estado.fase === "ubicando" || estado.fase === "buscando") && <Esqueletos />}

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
          !soloPuertos &&
          metros != null &&
          (estado.bucles.length === 0 ? (
            <EmptyState
              icon={<Icon name="distancia" className="size-6" aria-hidden />}
              title="No se ha podido trazar ninguna"
              description="Puede que no haya suficientes calles o caminos alrededor. Prueba desde otro sitio."
            />
          ) : (
            <>
              <ResumenVientoBanner viento={estado.viento} rumboSalida={estado.bucles[0].rumbo} />
              {/* Las rutas son tarjetas IGUALES —mapa, distancia, dos
                  insignias—, que es la definición literal de lo que `<Deck>`
                  reparte: 1 columna en el móvil, 2 desde 640 y hasta 3 en un
                  monitor.

                  EL `contents` DEL `<ul>` no es un truco de estilo: hace
                  desaparecer la CAJA de la lista sin desaparecer la lista, así
                  que los `<li>` pasan a ser casillas de la rejilla y un lector
                  de pantalla sigue anunciando «lista de N elementos».

                  Y EL `mb-1 last:mb-0` ES LA INVARIANTE DEL MÓVIL: el hueco
                  base de `<Deck>` son 12px y la lista iba con 16; los 4 que
                  faltan se ponen aquí y solo por debajo de 640. */}
              <Deck>
                <ul className="contents">
                  {estado.bucles.map((bucle) => (
                    <li key={bucle.id} className="mb-1 last:mb-0 sm:mb-0">
                      <FichaBucle bucle={bucle} objetivoM={metros} bici={bici} />
                    </li>
                  ))}
                </ul>
              </Deck>
            </>
          ))}

        {puertos.fase !== "nada" && (
          <section className="flex flex-col gap-3" aria-labelledby="con-puerto">
            {!soloPuertos && (
              <h3 id="con-puerto" className="text-sm font-semibold text-[color:var(--color-fg)]">
                Con puerto
              </h3>
            )}
            {soloPuertos && (
              <h3 id="con-puerto" className="sr-only">
                Rutas a puertos
              </h3>
            )}
            {puertos.fase === "buscando" && <Esqueletos />}
            {(puertos.fase === "ninguno" || puertos.fase === "error") && (
              <Prose>
                <p className="text-sm text-[color:var(--color-fg-muted)]">{puertos.motivo}</p>
              </Prose>
            )}
            {puertos.fase === "ok" && (
              <Deck>
                <ul className="contents">
                  {puertos.rutas.map((ruta) => (
                    <li key={ruta.id} className="mb-1 last:mb-0 sm:mb-0">
                      <FichaPuerto ruta={ruta} />
                    </li>
                  ))}
                </ul>
              </Deck>
            )}
          </section>
        )}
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

function Esqueletos() {
  return (
    <div aria-hidden>
      <Deck>
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="mb-1 last:mb-0 sm:mb-0">
            <EsqueletoFichaMapa />
          </div>
        ))}
      </Deck>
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

/**
 * Los km por carretera principal, en una línea: en el color de aviso de la app cuando los
 * hay, y sin icono ni caja, que es un dato y no una alarma (decisión del
 * atleta: avisar y dejar elegir). Por debajo de 100 m es cruzar una rotonda y
 * no se cuenta. A pie solo sale si hay algo que decir.
 */
function LineaPrincipal({ metros, siempre }: { metros: number; siempre: boolean }) {
  if (metros >= 100) {
    return (
      <p className="text-xs text-[color:var(--color-warning-text)]">{formatDistance(metros)} por carretera principal</p>
    );
  }
  if (!siempre) return null;
  return <p className="text-xs text-[color:var(--color-fg-muted)]">Sin carreteras principales</p>;
}

function FichaBucle({ bucle, objetivoM, bici }: { bucle: Bucle; objetivoM: number; bici: boolean }) {
  const desvioM = bucle.largoM - objetivoM;
  // ±5% es margen de andar por casa: nadie corre 8 km exactos.
  const ajusta = Math.abs(bucle.desvioPct) <= 5;

  return (
    <article className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] ">
      <MapaBucle coords={bucle.coords} />

      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-semibold text-[color:var(--color-fg)]">
            {formatDistance(bucle.largoM)}
          </p>
          <span className="text-xs text-[color:var(--color-fg-muted)]">
            {haciaDonde(bucle.rumbo)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={ajusta ? "success" : "neutral"}>
            {desvioM === 0
              ? "Justo lo que pide"
              : `${desvioM > 0 ? "+" : "−"}${desvioEnTexto(Math.abs(desvioM))}`}
          </Badge>
          <Badge tone="neutral">
            <Mountain className="mr-1 inline size-3" aria-hidden />
            {bucle.desnivelM} m de desnivel
          </Badge>
        </div>

        <LineaPrincipal metros={bucle.principalM} siempre={bici} />
      </div>
    </article>
  );
}

/** «+350 m» en una ruta de 8 km, «+4,2 km» en una de 120. */
function desvioEnTexto(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : formatDistance(m);
}

function FichaPuerto({ ruta }: { ruta: RutaAlPuerto }) {
  const { puerto } = ruta;
  const ajusta = ruta.desvioPct != null && Math.abs(ruta.desvioPct) <= 5;

  return (
    <article className="overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] ">
      <MapaBucle coords={ruta.coords} cima={[puerto.punto.lat, puerto.punto.lon]} />

      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-3">
          {/* Dos líneas y no una: «Alto de…» se cortaba justo donde el nombre empieza a decir cuál. */}
          <p className="line-clamp-2 min-w-0 text-sm font-semibold wrap-anywhere text-[color:var(--color-fg)]">{puerto.nombre}</p>
          {puerto.altitudM != null && (
            <span className="shrink-0 text-xs text-[color:var(--color-fg-muted)]">
              {puerto.altitudM.toLocaleString("es-ES")} m
            </span>
          )}
        </div>

        <p className="text-lg font-semibold text-[color:var(--color-fg)]">
          {formatDistance(ruta.largoM)}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral">{ruta.circular ? "Circular" : "Ida y vuelta"}</Badge>
          <Badge tone="neutral">
            <Mountain className="mr-1 inline size-3" aria-hidden />
            {ruta.desnivelM} m de desnivel
          </Badge>
          {ruta.desvioPct != null && (
            <Badge tone={ajusta ? "success" : "neutral"}>
              {ruta.desvioPct === 0 ? "Justo lo que pides" : `${ruta.desvioPct > 0 ? "+" : "−"}${Math.abs(ruta.desvioPct)} %`}
            </Badge>
          )}
        </div>

        <p className="text-xs text-[color:var(--color-fg-muted)]">
          {ruta.circular
            ? "Subes por un lado y bajas por otro."
            : "Subes y bajas por la misma carretera: no hay otra de poco tráfico."}
        </p>
        <LineaPrincipal metros={ruta.principalM} siempre />
      </div>
    </article>
  );
}
