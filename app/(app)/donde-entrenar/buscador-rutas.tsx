"use client";

import { useState, useTransition } from "react";
import { MapPin, Wind } from "lucide-react";

import {
  CLASE_LISTA,
  CLASE_PIE,
  CLASE_ROTULO,
  GrupoDeAjustes,
  piezasDeFila as f,
  piezasDeFormulario as pf,
} from "@/components/cuenta/lista-de-ajustes";
import { Deck } from "@/components/layout/layouts";
import { MapaBucle } from "@/components/rutas/mapa-bucle";
import { EsqueletoFichaMapa } from "@/components/rutas/esqueleto-ficha-mapa";
import { cn } from "@/lib/utils";
import type { Bucle } from "@/lib/rutas/bucles";
import type { DistanciaObjetivo } from "@/lib/rutas/distancia-sesion";
import { BUCLE_MAX_M, BUCLE_MIN_M, type TipoActividad } from "@/lib/rutas/bucles";
import type { RutaAlPuerto } from "@/lib/rutas/puertos";
import type { VientoEnRuta } from "@/lib/rutas/viento";
import { formatDistance } from "@/lib/actividades/format";

import { buscarRutasAPuertosCerca } from "./acciones-puertos";
import { buscarRutasCerca } from "./acciones-rutas";
import e from "./donde-entrenar.module.css";
import { FILA_QUIETA, FilaDeAccion, TarjetaDeAviso, TarjetaDeFallo, TarjetaDeFrase } from "./piezas";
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

  // Lo que pide, en una fila: de dónde sale la cifra, la cifra y qué se va a
  // trazar con ella. La distancia va a la derecha, fuerte, como un dato.
  const pide =
    soloPuertos && puerto?.nombre
      ? {
          titulo: `Subir ${puerto.nombre}`,
          cifra: null,
          detalle:
            metros != null
              ? `En unos ${formatDistance(metros)}, saliendo y volviendo a donde estés.`
              : "Saliendo y volviendo a donde estés.",
        }
      : metros != null
        ? {
            titulo: deHoy ? "Tu sesión de hoy" : "Lo que buscas",
            cifra: formatDistance(metros),
            detalle: demasiadoCorta
              ? "Es muy poco para trazar una ruta en bucle."
              : demasiadoLarga
                ? `Las rutas en bucle llegan hasta ${formatDistance(BUCLE_MAX_M[tipo])}.`
                : soloPuertos
                  ? "Puertos en carretera a esa distancia, saliendo y volviendo a donde estés."
                  : "Estas rutas salen y terminan donde estés.",
          }
        : null;

  const conNotas = objetivo?.origen === "tiempo" || (objetivo != null && objetivo.segundosSinConvertir > 0);

  return (
    <>
      <GrupoDeAjustes
        id="la-ruta-pide"
        className="pt-2!"
        pie={
          conNotas ? (
            <>
              {objetivo?.origen === "tiempo" && "Calculado con tus ritmos por zona, descansos incluidos. "}
              {objetivo != null &&
                objetivo.segundosSinConvertir > 0 &&
                // Callar esto haría creer que la cifra es la sesión entera.
                `Faltan ${Math.round(objetivo.segundosSinConvertir / 60)} min de la sesión que no se han podido pasar a metros, así que la ruta se queda algo corta.`}
            </>
          ) : undefined
        }
      >
        {pide && (
          <div className={FILA_QUIETA}>
            <div className={f.texto}>
              <p className={cn(f.titulo, e.nombre)}>{pide.titulo}</p>
              {pide.cifra && <span className={cn(pf.cifra, e.distancia)}>{pide.cifra}</span>}
              <p className={f.detalle}>{pide.detalle}</p>
            </div>
          </div>
        )}
        {sePuede && (
          <FilaDeAccion icono={MapPin} onClick={buscar} ocupado={ocupado}>
            {estado.fase === "ubicando"
              ? "Localizándote…"
              : ocupado
                ? "Trazando rutas…"
                : "Buscar rutas desde aquí"}
          </FilaDeAccion>
        )}
      </GrupoDeAjustes>

      {/* El hueco reservado tiene la forma de la ficha —mapa incluido— y va en
          la MISMA rejilla que los resultados. Ver `esqueleto-ficha-mapa.tsx`. */}
      {(estado.fase === "ubicando" || estado.fase === "buscando") && <Esqueletos className="pt-7" />}

      <div aria-live="polite" className="min-w-0">
        {estado.fase === "error" && (
          <TarjetaDeFallo
            id="la-ruta-fallo"
            motivo={estado.motivo}
            alReintentar={estado.reintentable ? buscar : undefined}
          />
        )}

        {estado.fase === "ok" &&
          !soloPuertos &&
          metros != null &&
          (estado.bucles.length === 0 ? (
            <TarjetaDeAviso
              id="la-ruta-ninguna"
              titulo="No se ha podido trazar ninguna"
              descripcion="Puede que no haya suficientes calles o caminos alrededor. Prueba desde otro sitio."
            />
          ) : (
            <>
              <ResumenVientoBanner viento={estado.viento} rumboSalida={estado.bucles[0].rumbo} />
              {/* Las rutas son fichas IGUALES —mapa y una fila—, que es lo que
                  `<Deck>` reparte: 1 columna en el móvil y 2 desde 640 (la
                  columna de Ajustes no pasa de 720).

                  EL `contents` DEL `<ul>` no es un truco de estilo: hace
                  desaparecer la CAJA de la lista sin desaparecer la lista, así
                  que los `<li>` pasan a ser casillas de la rejilla y un lector
                  de pantalla sigue anunciando «lista de N elementos». */}
              <Deck className="pt-7">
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
          <section className={cn("min-w-0", soloPuertos && "pt-7")} aria-labelledby="con-puerto">
            {!soloPuertos && (
              <h3 id="con-puerto" className={CLASE_ROTULO}>
                Con puerto
              </h3>
            )}
            {soloPuertos && (
              <h3 id="con-puerto" className="sr-only">
                Rutas a puertos
              </h3>
            )}
            {puertos.fase === "buscando" && <Esqueletos />}
            {(puertos.fase === "ninguno" || puertos.fase === "error") && <TarjetaDeFrase>{puertos.motivo}</TarjetaDeFrase>}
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

      <p className={CLASE_PIE}>
        Rutas trazadas con BRouter sobre datos de{" "}
        <a
          className={e.enlaceDePie}
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>
        . Tu ubicación no se guarda.
      </p>
    </>
  );
}

function Esqueletos({ className }: { className?: string }) {
  return (
    <div aria-hidden className={className}>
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

  // Una fila con su cuadrado, como cualquier dato de Ajustes.
  return (
    <GrupoDeAjustes id="la-ruta-viento">
      <div className={FILA_QUIETA} data-color="azul">
        <Wind className={f.icono} aria-hidden />
        <div className={f.texto}>
          <p className={f.titulo}>{resumen.frase}</p>
          {resumen.explicacionSalida && <p className={f.detalle}>{resumen.explicacionSalida}</p>}
        </div>
      </div>
    </GrupoDeAjustes>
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
    return <p className={cn(f.detalle, e.ojo)}>{formatDistance(metros)} por carretera principal</p>;
  }
  if (!siempre) return null;
  return <p className={f.detalle}>Sin carreteras principales</p>;
}

/**
 * La ficha de una ruta: el mapa a sangre y, debajo, UNA fila (lo que mide, hacia
 * dónde sale y, en gris, lo que se desvía de lo pedido y el desnivel). El marco
 * del mapa es la tarjeta lisa del kit: radio de tarjeta y sin sombra.
 */
function FichaBucle({ bucle, objetivoM, bici }: { bucle: Bucle; objetivoM: number; bici: boolean }) {
  const desvioM = bucle.largoM - objetivoM;
  // ±5% es margen de andar por casa: nadie corre 8 km exactos.
  const ajusta = Math.abs(bucle.desvioPct) <= 5;

  return (
    <article className={cn(CLASE_LISTA, e.ficha)}>
      <MapaBucle coords={bucle.coords} className={e.mapa} />

      <div className={cn(FILA_QUIETA, e.bajoElMapa)}>
        <div className={f.texto}>
          <p className={cn(f.titulo, e.nombre, "tabular-nums")}>{formatDistance(bucle.largoM)}</p>
          <span className={cn(f.valor, e.distancia)}>{haciaDonde(bucle.rumbo)}</span>
          <p className={f.detalle}>
            <span className={ajusta ? e.bien : undefined}>
              {desvioM === 0
                ? "Justo lo que pide"
                : `${desvioM > 0 ? "+" : "−"}${desvioEnTexto(Math.abs(desvioM))}`}
            </span>
            {" · "}
            {bucle.desnivelM} m de desnivel
          </p>
          <LineaPrincipal metros={bucle.principalM} siempre={bici} />
        </div>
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
    <article className={cn(CLASE_LISTA, e.ficha)}>
      <MapaBucle coords={ruta.coords} cima={[puerto.punto.lat, puerto.punto.lon]} className={e.mapa} />

      <div className={cn(FILA_QUIETA, e.bajoElMapa)}>
        <div className={f.texto}>
          {/* El nombre parte en dos líneas si hace falta: «Alto de…» se cortaba justo donde empieza a decir cuál. */}
          <p className={cn(f.titulo, e.nombre)}>{puerto.nombre}</p>
          <span className={cn(f.valor, e.distancia)}>{formatDistance(ruta.largoM)}</span>
          <p className={f.detalle}>
            {puerto.altitudM != null && <>Cima a {puerto.altitudM.toLocaleString("es-ES")} m · </>}
            {ruta.circular ? "Circular" : "Ida y vuelta"} · {ruta.desnivelM} m de desnivel
            {ruta.desvioPct != null && (
              <>
                {" · "}
                <span className={ajusta ? e.bien : undefined}>
                  {ruta.desvioPct === 0 ? "Justo lo que pides" : `${ruta.desvioPct > 0 ? "+" : "−"}${Math.abs(ruta.desvioPct)} %`}
                </span>
              </>
            )}
          </p>
          <p className={f.detalle}>
            {ruta.circular
              ? "Subes por un lado y bajas por otro."
              : "Subes y bajas por la misma carretera: no hay otra de poco tráfico."}
          </p>
          <LineaPrincipal metros={ruta.principalM} siempre />
        </div>
      </div>
    </article>
  );
}
