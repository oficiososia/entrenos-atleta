"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MapPin } from "lucide-react";
import { Icon } from "@/components/ui/icon";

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
import type { Exigencia } from "@/lib/rutas/exigencia";
import type { TramoEncontrado } from "@/lib/rutas/osm/zonas";
import { formatDistance } from "@/lib/actividades/format";

import { buscarTramosCerca } from "./acciones-tramos";
import e from "./donde-entrenar.module.css";
import { FILA_QUIETA, FilaDeAccion, TarjetaDeAviso, TarjetaDeFallo } from "./piezas";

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
    <>
      {/* Lo que pide la serie, en una fila: la serie, el largo del tramo (el
          dato, a la derecha) y cómo tiene que ser. */}
      <GrupoDeAjustes
        id="los-tramos-piden"
        className="pt-2!"
        pie={
          deporte === "bici"
            ? // Los tramos salen de la red de a pie y de bici (`lib/rutas/osm/vias.ts`):
              // sin carreteras, que es donde están casi todos los puertos.
              "Se buscan en caminos, carriles bici y calles tranquilas a unos 3 km de ti. Las carreteras no entran, así que un puerto de carretera no saldrá aquí."
            : undefined
        }
      >
        <div className={FILA_QUIETA}>
          <div className={f.texto}>
            <p className={cn(f.titulo, e.nombre)}>{exigencia.etiqueta}</p>
            <span className={cn(pf.cifra, e.distancia)}>{formatDistance(exigencia.largoM)}</span>
            <p className={f.detalle}>
              {exigencia.repeticiones > 1 ? "Necesitan" : "Necesita"} un tramo{" "}
              {exigencia.pendiente.min < 0
                ? "llano y sin cruces"
                : `en cuesta del ${exigencia.pendiente.min} al ${exigencia.pendiente.max}%`}
              .
            </p>
          </div>
        </div>
        <FilaDeAccion
          icono={MapPin}
          onClick={buscar}
          ocupado={ocupado}
          disabled={estado.fase === "calculando"}
        >
          {estado.fase === "ubicando"
            ? "Localizándote…"
            : estado.fase === "buscando"
              ? "Buscando…"
              : "Buscar tramos cerca"}
        </FilaDeAccion>
      </GrupoDeAjustes>

      {/* El hueco reservado tiene la forma de la ficha y va en la misma
          rejilla, así que al llegar los tramos no salta ni de alto ni de
          reparto. */}
      {ocupado && (
        <div aria-hidden className="pt-7">
          <Deck>
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="mb-1 last:mb-0 sm:mb-0">
                <EsqueletoFichaMapa />
              </div>
            ))}
          </Deck>
        </div>
      )}

      <div aria-live="polite" className="min-w-0">
        {/* «Calculando» y «no hay nada» son cosas distintas, y confundirlas
            haría creer al atleta que su barrio no tiene un solo tramo bueno. */}
        {estado.fase === "calculando" && (
          <TarjetaDeAviso
            id="los-tramos-calculando"
            esperando
            titulo="Calculando los tramos de tu zona"
            descripcion="Es la primera vez que alguien busca por aquí: se miden las calles y su desnivel. Tarda un minuto o dos; si te vas, al volver ya estarán."
          />
        )}

        {estado.fase === "sin-cobertura" && (
          <TarjetaDeAviso
            id="los-tramos-sin-cobertura"
            titulo="Los tramos solo están en España"
            descripcion="El desnivel sale del modelo del terreno del IGN, que solo cubre España. Las rutas y las instalaciones sí funcionan aquí."
          />
        )}

        {estado.fase === "error" && (
          <TarjetaDeFallo
            id="los-tramos-fallo"
            motivo={estado.motivo}
            alReintentar={estado.reintentable ? buscar : undefined}
          />
        )}

        {estado.fase === "ok" &&
          (estado.tramos.length === 0 ? (
            <TarjetaDeAviso
              id="los-tramos-ninguno"
              titulo="Ningún tramo llega"
              descripcion="Alrededor no hay ninguna calle o camino lo bastante largo y sin cruces para esta serie."
            />
          ) : (
            <>
              {/* Cuántos sirven, de rótulo de las fichas. */}
              <p className={CLASE_ROTULO}>
                {sirven.length === 0
                  ? "Ninguno de los tramos de alrededor aguanta la serie entera."
                  : `${sirven.length} ${sirven.length === 1 ? "tramo aguanta" : "tramos aguantan"} la serie entera.`}
              </p>
              {/* Fichas iguales —mapa y una fila—: van a `<Deck>`, igual que
                  las rutas de arriba. El `<ul className="contents">` conserva
                  la lista para el lector de pantalla haciendo desaparecer solo
                  su caja. */}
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

      <p className={CLASE_PIE}>
        Trazado de{" "}
        <a
          className={e.enlaceDePie}
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>
        . Alturas: obra derivada de MDT05 CC-BY 4.0 scne.es.
      </p>
    </>
  );
}

/**
 * La ficha de un tramo: el mapa a sangre y, debajo, UNA fila (el nombre, a
 * cuánto está y, en gris, lo que mide, lo que sube y si aguanta la serie). El
 * marco del mapa es la tarjeta lisa del kit: radio de tarjeta y sin sombra.
 */
function FichaTramo({ tramo }: { tramo: TramoEncontrado }) {
  return (
    <article className={cn(CLASE_LISTA, e.ficha)}>
      <MapaBucle coords={tramo.coords.map((c) => [c.lat, c.lon])} className={e.mapa} />

      <div className={cn(FILA_QUIETA, e.bajoElMapa)}>
        <div className={f.texto}>
          <h3 className={cn(f.titulo, e.nombre)}>{tramo.nombre ?? "Sin nombre en el mapa"}</h3>
          <span className={cn(f.valor, e.distancia)}>a {formatDistance(tramo.distanciaM)}</span>
          {/* El desnivel ACUMULADO, no la pendiente entre las puntas: un
              sube-y-baja tiene pendiente neta cero y arruina la serie igual. */}
          <p className={f.detalle}>
            <span className={tramo.sirve ? e.bien : undefined}>{tramo.largoM} m</span> · {tramo.desnivelPorKm} m/km de
            subida
            {tramo.superficie && <> · {tramo.superficie}</>}
          </p>
          {tramo.sirve && (
            <p className={cn(f.detalle, e.bien, e.conMarca)}>
              <Icon name="hecho" aria-hidden />
              Aguanta la serie
            </p>
          )}

          {tramo.subeHacia && (
            <p className={f.detalle}>
              Sube {tramo.subeHacia}, al {Math.abs(tramo.pendienteMediaPct)}% de media.
            </p>
          )}

          {tramo.motivo && <p className={f.detalle}>{tramo.motivo}</p>}
        </div>
      </div>
    </article>
  );
}
