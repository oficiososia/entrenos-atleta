"use client";

import { useState, useTransition } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import { EmptyState } from "@/components/ui/empty-state";
import { CardSkeleton } from "@/components/ui/skeleton";
import { Deck, Prose } from "@/components/layout/layouts";
import { cn } from "@/lib/utils";
import {
  etiquetaVaso,
  TIPOS_INSTALACION,
  vasosDeNado,
  type Instalacion,
  type TipoInstalacion,
} from "@/lib/instalaciones/tipos";
import { formatDistance } from "@/lib/actividades/format";

import { buscarCerca } from "./acciones-instalaciones";

/**
 * Cada tipo habla el color de SU disciplina, con los tokens que ya usa el
 * resto de la app (`--color-discipline-*`, los mismos del hero de la agenda y
 * del calendario). Así una piscina es del azul de natación aquí y allí.
 *
 * El gimnasio se queda en `--color-brand` porque la fuerza no tiene token de
 * disciplina en el sistema: inventarle un color nuevo aquí crearía una cuarta
 * paleta suelta, que es justo lo que `lib/design/tokens.ts` vino a matar.
 */
const CONFIG: Record<
  TipoInstalacion,
  { etiqueta: string; singular: string; icono: ComponenteIcono; color: string }
> = {
  piscina: {
    etiqueta: "Piscinas",
    singular: "piscina",
    icono: iconoNexo("natacion"),
    color: "var(--color-discipline-natacion)",
  },
  gimnasio: {
    etiqueta: "Gimnasios",
    singular: "gimnasio",
    icono: iconoNexo("fuerza"),
    color: "var(--color-brand)",
  },
  "pista-atletismo": {
    etiqueta: "Pistas",
    singular: "pista",
    icono: iconoNexo("tiempo"),
    color: "var(--color-discipline-carrera)",
  },
};

const RADIO_M = 5_000;

/**
 * Estados de la búsqueda. `error` NO comparte sitio con «no hay resultados»:
 * el atleta tiene que poder distinguir «no hay piscinas a 5 km» de «no he
 * podido mirar».
 */
type Estado =
  | { fase: "inicial" }
  | { fase: "ubicando" }
  | { fase: "buscando" }
  | { fase: "ok"; instalaciones: Instalacion[] }
  | { fase: "error"; motivo: string; reintentable: boolean };

function motivoGeo(error: GeolocationPositionError): { motivo: string; reintentable: boolean } {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return {
        motivo:
          "Has denegado el permiso de ubicación. Actívalo desde el icono de la barra de direcciones y vuelve a intentarlo.",
        reintentable: false,
      };
    case error.POSITION_UNAVAILABLE:
      return {
        motivo: "Tu dispositivo no ha podido determinar dónde estás ahora mismo.",
        reintentable: true,
      };
    default:
      return { motivo: "Ha tardado demasiado en localizarte.", reintentable: true };
  }
}

export function BuscadorInstalaciones({ tipoInicial }: { tipoInicial?: TipoInstalacion | null }) {
  // El banner de «Hoy» llega con el tipo que toca ya elegido; entrando a pelo,
  // piscina, que es el caso con más información que dar.
  const [tipos, setTipos] = useState<TipoInstalacion[]>([tipoInicial ?? "piscina"]);
  const [estado, setEstado] = useState<Estado>({ fase: "inicial" });
  const [, startTransition] = useTransition();

  function alternar(tipo: TipoInstalacion) {
    setTipos((previos) =>
      previos.includes(tipo) ? previos.filter((t) => t !== tipo) : [...previos, tipo],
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
    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        setEstado({ fase: "buscando" });
        startTransition(async () => {
          const resultado = await buscarCerca({
            lat: posicion.coords.latitude,
            lon: posicion.coords.longitude,
            radioM: RADIO_M,
            tipos,
          });

          setEstado(
            resultado.estado === "ok"
              ? { fase: "ok", instalaciones: resultado.instalaciones }
              : { fase: "error", motivo: resultado.motivo, reintentable: true },
          );
        });
      },
      (error) => setEstado({ fase: "error", ...motivoGeo(error) }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  }

  const ocupado = estado.fase === "ubicando" || estado.fase === "buscando";

  return (
    <div className="flex flex-col gap-5">
      {/* LOS TRES CHIPS Y LA LLAMADA, EN LA MISMA FILA A PARTIR DE 640px Y
          PEGADA A ELLOS.

          Apilados dejaban ~380px vacíos a la derecha de «Gimnasios · Piscinas ·
          Pistas» y otra fila entera para un botón estirado de borde a borde, así
          que juntarlos en una fila estaba bien. Lo que estaba mal era el
          `sm:justify-between`, y se vio midiendo: repartía el sobrante ENTRE los
          dos, y a 1440 dejaba el botón arrancando en x=1227 mientras los chips
          acababan en x≈620. SEISCIENTOS PÍXELES de vacío entre una acción y
          exactamente lo que esa acción usa. Desterrado al extremo derecho, y en
          gris, «Buscar cerca de mí» dejaba de parecer la llamada principal de la
          pantalla para parecer un control de esquina.

          En el móvil es una barra de ancho completo justo debajo de los chips:
          pegada a ellos. Aquí se conserva esa misma relación —la acción al lado
          de lo que filtra— y el ancho sobrante se va todo a la derecha, que es
          donde no molesta. Es el CONTRATO §2 bis en una línea: la misma app, más
          ancha; no una app distinta que reparte sus piezas por el monitor.

          El hueco es `sm:gap-3` (12px) y no los 24 de antes: los chips se
          separan 8px entre sí, así que 12 es lo justo para que el botón se lea
          como OTRA cosa —una acción, no un cuarto filtro— sin despegarse del
          grupo.

          En el móvil no cambia nada: `flex-col` y el mismo `gap-5` de 20px que
          separaba a los dos hermanos cuando eran hijos sueltos del contenedor
          de arriba. */}
      <div className="flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        {/* Los tres chips en UNA fila (pulido 9-nov, C-23: a 390 «Pistas» se
            quedaba sola en la segunda): píldoras de `--control-chip` (40) con
            la diana a 44 por el `::after`. Donde no caben (320), la fila se
            desliza con su flecha (`<DesplazableHorizontal>`), sin partirse. */}
        <DesplazableHorizontal
          etiqueta="Tipo de instalación"
          anteriores="Ver tipos anteriores"
          siguientes="Ver más tipos"
          clasePista="gap-2 py-0.5"
        >
          {TIPOS_INSTALACION.map((tipo) => {
            const { etiqueta, icono: Icono, color } = CONFIG[tipo];
            const activo = tipos.includes(tipo);
            return (
              <button
                key={tipo}
                type="button"
                onClick={() => alternar(tipo)}
                aria-pressed={activo}
                className={cn(
                  // Pastillas (Amanecer): la elegida, rellena en tinta como la
                  // opción activa del selector común; las demás, en el vidrio,
                  // con el icono en el color de su disciplina.
                  //
                  // 44px de alto mínimo mientras haya dedo —móvil Y tablet—, y
                  // 36 solo de 1024 para arriba, donde el ratón da precisión
                  // (el mismo corte que `button.tsx` e `input.tsx`).
                  "relative inline-flex h-[var(--control-chip)] cursor-pointer items-center gap-1.5 rounded-[var(--radio-pildora)] border px-3.5 after:absolute after:-inset-y-0.5 after:inset-x-0 after:content-['']",
                  "text-[length:var(--fs-4)] font-bold pulsable",
                  activo
                    ? "border-transparent bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)]"
                    : "vidrio-pastilla text-[color:var(--color-fg-muted)]",
                )}
              >
                <Icono
                  className="size-4 shrink-0"
                  style={activo ? undefined : { color }}
                  aria-hidden
                />
                {etiqueta}
              </button>
            );
          })}
        </DesplazableHorizontal>

        {/* La acción principal de la pestaña en la forma común: la píldora
            `grande` en oro (pulido 9-nov, C-22; antes un oro rectangular de 8).
            A todo el ancho en el móvil y a su medida desde 640; `sm:shrink-0`
            para que la fila no se la coma cuando los chips ocupan mucho. */}
        <Button
          variant="oro"
          size="grande"
          onClick={buscar}
          disabled={ocupado || tipos.length === 0}
          aria-busy={ocupado || undefined}
          className="sm:w-auto sm:shrink-0"
        >
          <MapPin className="size-5" aria-hidden />
          {estado.fase === "ubicando"
            ? "Localizándote…"
            : estado.fase === "buscando"
              ? "Buscando…"
              : "Buscar cerca de mí"}
        </Button>
      </div>

      {/* Reserva de espacio mientras carga: sin esto la lista aparece de golpe
          y empuja el resto de la página hacia abajo. Va en el MISMO `<Deck>`
          que los resultados, o el hueco reservado tendría un reparto (una
          columna) y lo que llega otro (dos o tres). */}
      {ocupado && (
        <div aria-hidden>
          <Deck>
            {Array.from({ length: 3 }, (_, i) => (
              <CardSkeleton key={i} rows={1} />
            ))}
          </Deck>
        </div>
      )}

      <div aria-live="polite">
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

        {estado.fase === "ok" && <Resultados instalaciones={estado.instalaciones} tipos={tipos} />}
      </div>

      {/* El pie es texto seguido: a 1440 sin tope daría ~205 caracteres en una
          línea. `<Prose>` no acota nada por debajo de 1024, así que el móvil
          queda idéntico. */}
      <Prose>
        <p className="text-xs leading-relaxed text-[color:var(--color-fg-subtle)]">
          Ubicaciones de{" "}
          <a
            className="underline decoration-dotted underline-offset-2 hover:text-[color:var(--color-fg-muted)]"
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            OpenStreetMap
          </a>
          . Horarios y medidas de vaso, del censo municipal. Tu ubicación no se guarda.
        </p>
      </Prose>
    </div>
  );
}

/**
 * Agrupa por tipo cuando hay más de uno seleccionado.
 *
 * No es un capricho: con los tres tipos a la vez la primera prueba en vivo
 * devolvió 191 fichas seguidas. Una lista plana de 191 elementos sin ninguna
 * separación no se lee — hay que poder saltar a «Pistas» sin recorrer 150
 * gimnasios.
 */
function Resultados({
  instalaciones,
  tipos,
}: {
  instalaciones: Instalacion[];
  tipos: TipoInstalacion[];
}) {
  if (instalaciones.length === 0) {
    return (
      <EmptyState
        icon={<MapPin className="size-6" aria-hidden />}
        title="Nada a 5 km"
        className="vidrio rounded-[var(--radius-tarjeta)] border-[color:var(--vidrio-borde)]"
        description="No hay instalaciones de ese tipo cerca de ti en el mapa. Prueba con otro tipo."
      />
    );
  }

  const conSecciones = tipos.length > 1;
  if (!conSecciones) {
    return <Lista instalaciones={instalaciones} />;
  }

  return (
    <div className="flex flex-col gap-6">
      {TIPOS_INSTALACION.filter((t) => tipos.includes(t)).map((tipo) => {
        const delTipo = instalaciones.filter((i) => i.tipo === tipo);
        if (delTipo.length === 0) return null;
        const { etiqueta, icono: Icono, color } = CONFIG[tipo];

        return (
          <section key={tipo} className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 text-[length:var(--fs-5)] font-extrabold text-[color:var(--color-fg)]">
              <Icono className="size-4 shrink-0" style={{ color }} aria-hidden />
              {etiqueta}
              <span className="font-normal text-[color:var(--color-fg-subtle)]">
                {delTipo.length}
              </span>
            </h2>
            <Lista instalaciones={delTipo} />
          </section>
        );
      })}
    </div>
  );
}

/**
 * Cuántas fichas se enseñan antes de pedir «ver más».
 *
 * En vivo, 5 km alrededor de Sol devuelven 165 gimnasios. Una lista de 165
 * tarjetas no se recorre: el atleta quiere las de al lado, y si no le sirven
 * ninguna, cambia de tipo. El resto no se esconde en silencio —el botón dice
 * cuántas faltan— porque un tope callado se lee como «esto es todo lo que hay».
 */
const TOPE_INICIAL = 8;

function Lista({ instalaciones }: { instalaciones: Instalacion[] }) {
  const [ampliada, setAmpliada] = useState(false);
  const ocultas = instalaciones.length - TOPE_INICIAL;
  const visibles = ampliada ? instalaciones : instalaciones.slice(0, TOPE_INICIAL);

  return (
    <div className="flex flex-col gap-3">
      {/* Las fichas son tarjetas IGUALES —título, distancia, dos o tres
          insignias—, o sea exactamente lo que `<Deck>` reparte: 1 columna en el
          móvil, 2 desde 640 y hasta 3 en un monitor. En columna única a 1440
          cada ficha medía 1136px de ancho para tres palabras, con el raíl de
          color de la disciplina a la izquierda y la distancia perdida a un
          metro de distancia a la derecha.

          A 390px NO se mueve un píxel: el hueco base de `<Deck>` son 12px, que
          es el `gap-3` que esta lista ya tenía.

          El `<ul className="contents">` hace desaparecer la CAJA de la lista
          sin desaparecer la lista: los `<li>` pasan a ser casillas de la
          rejilla —un envoltorio normal las colapsaría todas en UNA casilla— y
          un lector de pantalla sigue anunciando «lista de N elementos». */}
      <Deck>
        <ul className="contents">
          {visibles.map((instalacion) => (
            <li key={instalacion.id}>
              <Ficha instalacion={instalacion} />
            </li>
          ))}
        </ul>
      </Deck>
      {/* Sin `min-h-11` (anulaba el `lg:h-9` del botón) y anclado a la
          izquierda en escritorio: estirado a tres columnas era una diana de
          1136px para cuatro palabras. */}
      {!ampliada && ocultas > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="sm:self-start"
          onClick={() => setAmpliada(true)}
        >
          Ver {ocultas === 1 ? "la restante" : `las ${ocultas} restantes`}
        </Button>
      )}
    </div>
  );
}

const ETIQUETA_ACCESO: Record<Instalacion["acceso"], string | null> = {
  libre: "Acceso libre",
  pago: "De pago",
  socios: "Solo socios",
  // `desconocido` no pinta nada: un hueco honesto es mejor que una etiqueta
  // que parezca información.
  desconocido: null,
};

function Ficha({ instalacion }: { instalacion: Instalacion }) {
  const { color, singular } = CONFIG[instalacion.tipo];
  const vaso = etiquetaVaso(instalacion);
  const acceso = ETIQUETA_ACCESO[instalacion.acceso];
  const tieneFicha = instalacion.fuentes.some((f) => f.origen === "municipal");

  // El vaso que se enseña es el más largo, y puede estar al aire libre. En el
  // censo real de Madrid pasa: el CDM Moscardó tiene 25 m cubierta y 50 m
  // descubierta. Enseñar «50 m» a secas manda al atleta en enero a una piscina
  // que abre en junio, así que la descubierta SIEMPRE se avisa, y si hay una
  // cubierta detrás se dice cuál es.
  const nado = vasosDeNado(instalacion);
  const principal = nado.at(0) ?? null;
  const alAireLibre = principal?.cubierto === false;
  const cubiertaAlternativa = alAireLibre
    ? (nado.find((v) => v.cubierto === true && v.largoM !== null) ?? null)
    : null;

  return (
    <article className="vidrio relative h-full p-4 pl-7">
      {/* Raya de disciplina: identifica el tipo de un vistazo al recorrer la
          lista, sin gastar una línea de texto en repetir «piscina». Dentro de
          la tarjeta y redondeada, como la de la lista del Calendario. */}
      <span
        className="absolute inset-y-4 left-3 w-1.5 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden
      />

      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[length:var(--fs-4-5)] font-extrabold wrap-anywhere text-[color:var(--color-fg)]">
          {instalacion.nombre ?? `Sin nombre en el mapa`}
        </h3>
        <span className="shrink-0 text-xs text-[color:var(--color-fg-muted)]">
          {formatDistance(instalacion.distanciaM)}
        </span>
      </div>

      {/* El vaso es EL dato de esta pantalla para natación: si lo sabemos, se
          ve antes que nada. Por eso va con el color de la disciplina y no como
          un badge gris más entre los otros. */}
      {vaso && (
        <>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[length:var(--fs-6)] font-black" style={{ color }}>
              {vaso}
            </span>
            <span className="text-xs text-[color:var(--color-fg-muted)]">
              de vaso{alAireLibre ? ", al aire libre" : ""}
            </span>
          </p>
          {cubiertaAlternativa && (
            <p className="text-xs text-[color:var(--color-fg-muted)]">
              Cubierta todo el año: {cubiertaAlternativa.largoM} m.
            </p>
          )}
        </>
      )}

      {(acceso || alAireLibre || instalacion.superficie || instalacion.calles !== null) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {alAireLibre && <Badge tone="warning">Temporada de verano</Badge>}
          {acceso && <Badge tone="neutral">{acceso}</Badge>}
          {instalacion.superficie && <Badge tone="neutral">{instalacion.superficie}</Badge>}
          {instalacion.calles !== null && (
            <Badge tone="neutral">{instalacion.calles} calles</Badge>
          )}
        </div>
      )}

      {/* El caso que más importa decir bien: hay piscina, pero no sabemos de
          cuánto es el vaso. Callarlo haría creer que la lista está completa. */}
      {instalacion.tipo === "piscina" && vaso === null && (
        <p className="mt-2 text-xs text-[color:var(--color-fg-subtle)]">
          {tieneFicha
            ? "Sin vaso de nado: el censo solo recoge vasos de recreo o enseñanza."
            : "Medida del vaso sin datos."}
        </p>
      )}

      {/* El destino táctil es la TARJETA ENTERA, no el enlace de abajo.
          Antes el enlace llevaba `min-h-11` para cumplir los 44 px de área
          táctil y eso inflaba la tarjeta: un gimnasio con nombre y distancia
          ocupaba lo mismo que una piscina con ficha completa. Estirando el
          ancla sobre la tarjeta el área táctil pasa de 44 px a toda la caja y
          la lista recupera densidad. El texto de abajo se queda como pista
          visual, ya anunciado por el `aria-label` del ancla. */}
      {instalacion.web && (
        <>
          <a
            href={instalacion.web}
            target="_blank"
            rel="noreferrer"
            aria-label={`Horarios y tarifas de ${instalacion.nombre ?? singular} (abre en otra pestaña)`}
            className="absolute inset-0 rounded-[inherit]"
          />
          <p
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[color:var(--color-brand-text)]"
            aria-hidden
          >
            Ver horarios y tarifas
            <ExternalLink className="size-3 shrink-0" />
          </p>
        </>
      )}
    </article>
  );
}
