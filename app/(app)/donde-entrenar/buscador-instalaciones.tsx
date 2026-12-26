"use client";

import { useState, useTransition } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

import k from "@/components/cuenta/ajustes.module.css";
import {
  CLASE_LISTA,
  CLASE_PIE,
  CLASE_ROTULO,
  FilaDeAjustesEsqueleto,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFila as f,
  piezasDeFormulario as pf,
  type ColorDeFila,
} from "@/components/cuenta/lista-de-ajustes";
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
import e from "./donde-entrenar.module.css";
import { FILA_QUIETA, FilaDeAccion, TarjetaDeAviso, TarjetaDeFallo } from "./piezas";

/**
 * Cada tipo, con su icono y el color de su cuadrado en la fila: los de la
 * lista de Ajustes (`ColorDeFila`), que llevan el icono en blanco y pasan AA
 * en claro y en oscuro. La piscina, azul como el agua; la pista, verde como la
 * carrera; el gimnasio, en el gris noche (la fuerza no tiene color propio).
 * Hasta el 23-dic iban en `--color-discipline-*`, que en oscuro son tonos
 * claros y no admiten un icono blanco encima.
 */
const CONFIG: Record<
  TipoInstalacion,
  { etiqueta: string; singular: string; icono: ComponenteIcono; color: ColorDeFila }
> = {
  piscina: {
    etiqueta: "Piscinas",
    singular: "piscina",
    icono: iconoNexo("natacion"),
    color: "azul",
  },
  gimnasio: {
    etiqueta: "Gimnasios",
    singular: "gimnasio",
    icono: iconoNexo("fuerza"),
    color: "noche",
  },
  "pista-atletismo": {
    etiqueta: "Pistas",
    singular: "pista",
    icono: iconoNexo("tiempo"),
    color: "verde",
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
    <GruposDeAjustes>
      {/* Qué se busca y la acción, en UN grupo: las tres opciones a partes
          iguales (caben en una línea también a 360) y, debajo, la fila que
          busca. Sin ningún tipo marcado, la fila se apaga y el pie dice por qué. */}
      <GrupoDeAjustes
        id="tipo-de-instalacion"
        titulo="Tipo de instalación"
        pie={tipos.length === 0 ? "Marca al menos un tipo para buscar." : undefined}
      >
        <div className={cn(pf.bloque, e.soloOpciones)}>
          <div role="group" aria-labelledby="tipo-de-instalacion" className={cn(pf.opciones, e.tres)}>
            {TIPOS_INSTALACION.map((tipo) => {
              const activo = tipos.includes(tipo);
              return (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => alternar(tipo)}
                  aria-pressed={activo}
                  className={pf.opcion}
                >
                  {CONFIG[tipo].etiqueta}
                </button>
              );
            })}
          </div>
        </div>
        <FilaDeAccion icono={MapPin} onClick={buscar} ocupado={ocupado} disabled={tipos.length === 0}>
          {estado.fase === "ubicando"
            ? "Localizándote…"
            : estado.fase === "buscando"
              ? "Buscando…"
              : "Buscar cerca de mí"}
        </FilaDeAccion>
      </GrupoDeAjustes>

      {/* Reserva de espacio mientras carga, con la forma de lo que llega: un
          grupo de filas con su cuadrado, el nombre y una línea debajo. */}
      {ocupado && (
        <div aria-hidden>
          <GrupoDeAjustes id="instalaciones-cargando">
            {Array.from({ length: 4 }, (_, i) => (
              <FilaDeAjustesEsqueleto key={i} ancho={["52%", "40%", "58%", "46%"][i]} conDetalle />
            ))}
          </GrupoDeAjustes>
        </div>
      )}

      <div aria-live="polite" className="min-w-0">
        {estado.fase === "error" && (
          <TarjetaDeFallo
            id="instalaciones-fallo"
            motivo={estado.motivo}
            alReintentar={estado.reintentable ? buscar : undefined}
          />
        )}

        {estado.fase === "ok" && <Resultados instalaciones={estado.instalaciones} tipos={tipos} />}
      </div>

      <p className={CLASE_PIE}>
        Ubicaciones de{" "}
        <a
          className={e.enlaceDePie}
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>
        . Horarios y medidas de vaso, del censo municipal. Tu ubicación no se guarda.
      </p>
    </GruposDeAjustes>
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
      <TarjetaDeAviso
        id="instalaciones-ninguna"
        titulo="Nada a 5 km"
        descripcion="No hay instalaciones de ese tipo cerca de ti en el mapa. Prueba con otro tipo."
      />
    );
  }

  const conSecciones = tipos.length > 1;
  if (!conSecciones) {
    return <Lista id="instalaciones-lista" instalaciones={instalaciones} />;
  }

  return (
    <>
      {TIPOS_INSTALACION.filter((t) => tipos.includes(t)).map((tipo) => {
        const delTipo = instalaciones.filter((i) => i.tipo === tipo);
        if (delTipo.length === 0) return null;

        // El rótulo del grupo: el tipo y cuántas hay.
        return (
          <Lista
            key={tipo}
            id={`instalaciones-${tipo}`}
            titulo={`${CONFIG[tipo].etiqueta} · ${delTipo.length}`}
            instalaciones={delTipo}
          />
        );
      })}
    </>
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

function Lista({ id, titulo, instalaciones }: { id: string; titulo?: string; instalaciones: Instalacion[] }) {
  const [ampliada, setAmpliada] = useState(false);
  const ocultas = instalaciones.length - TOPE_INICIAL;
  const visibles = ampliada ? instalaciones : instalaciones.slice(0, TOPE_INICIAL);

  // Un grupo con una fila por instalación y, al final, la fila que enseña el
  // resto. La tarjeta ES la lista (`<ul>`) y cada fila, un `<li>`: el lector
  // de pantalla sigue anunciando «lista de N elementos». Va a mano y no con
  // `<GrupoDeAjustes>` porque el filete del kit lo ponen los hijos directos de
  // la tarjeta.
  return (
    <section className={k.grupo} aria-labelledby={titulo ? id : undefined} data-sin-rotulo={titulo ? undefined : ""}>
      {titulo ? (
        <h2 id={id} className={CLASE_ROTULO}>
          {titulo}
        </h2>
      ) : null}
      <ul className={CLASE_LISTA}>
        {visibles.map((instalacion) => (
          <li
            key={instalacion.id}
            className={cn(FILA_QUIETA, e.filaDeInstalacion)}
            data-color={CONFIG[instalacion.tipo].color}
          >
            <Ficha instalacion={instalacion} />
          </li>
        ))}
        {!ampliada && ocultas > 0 && (
          <li>
            <FilaDeAccion onClick={() => setAmpliada(true)}>
              Ver {ocultas === 1 ? "la restante" : `las ${ocultas} restantes`}
            </FilaDeAccion>
          </li>
        )}
      </ul>
    </section>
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
  const { singular } = CONFIG[instalacion.tipo];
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

  const { icono: Icono } = CONFIG[instalacion.tipo];
  const datos = [acceso, instalacion.superficie, instalacion.calles !== null ? `${instalacion.calles} calles` : null].filter(
    (d): d is string => Boolean(d),
  );

  return (
    <>
      {/* El cuadrado de su tipo: identifica piscina, pista o gimnasio de un
          vistazo al recorrer la lista, sin gastar una línea en repetirlo. */}
      <Icono className={f.icono} aria-hidden />

      <div className={f.texto}>
        <h3 className={cn(f.titulo, e.nombre)}>{instalacion.nombre ?? `Sin nombre en el mapa`}</h3>
        <span className={cn(f.valor, e.distancia)}>{formatDistance(instalacion.distanciaM)}</span>

        {/* El vaso es EL dato de esta pantalla para natación: si lo sabemos, se
            ve antes que nada, en la tinta fuerte y no en el gris de lo demás. */}
        {vaso && (
          <>
            <p className={f.detalle}>
              <span className={e.dato}>{vaso}</span> de vaso{alAireLibre ? ", al aire libre" : ""}
            </p>
            {cubiertaAlternativa && (
              <p className={f.detalle}>Cubierta todo el año: {cubiertaAlternativa.largoM} m.</p>
            )}
          </>
        )}

        {(alAireLibre || datos.length > 0) && (
          <p className={f.detalle}>
            {alAireLibre && <span className={e.ojo}>Temporada de verano</span>}
            {alAireLibre && datos.length > 0 && " · "}
            {datos.join(" · ")}
          </p>
        )}

        {/* El caso que más importa decir bien: hay piscina, pero no sabemos de
            cuánto es el vaso. Callarlo haría creer que la lista está completa. */}
        {instalacion.tipo === "piscina" && vaso === null && (
          <p className={f.detalle}>
            {tieneFicha
              ? "Sin vaso de nado: el censo solo recoge vasos de recreo o enseñanza."
              : "Medida del vaso sin datos."}
          </p>
        )}

        {/* El destino táctil es la FILA ENTERA, no el enlace de abajo: el
            ancla se estira sobre la fila (de 44 px para arriba) y el texto se
            queda como pista visual, ya anunciado por el `aria-label` del
            ancla. */}
        {instalacion.web && (
          <p className={cn(f.detalle, e.enlace)} aria-hidden>
            Ver horarios y tarifas
            <ExternalLink />
          </p>
        )}
      </div>

      {instalacion.web && (
        <a
          href={instalacion.web}
          target="_blank"
          rel="noreferrer"
          aria-label={`Horarios y tarifas de ${instalacion.nombre ?? singular} (abre en otra pestaña)`}
          className={cn(e.cubre, "pulsable pulsable-fila")}
        />
      )}
    </>
  );
}
