"use client";

/**
 * EL MAPA DEL RECORRIDO de una actividad: su traza (la polilínea simplificada
 * de `lib/actividades/traza.ts`) sobre las teselas de OpenStreetMap, con su
 * atribución (la licencia ODbL la exige visible). Leaflet no se puede pintar
 * en el servidor: cada primitiva se carga con `ssr: false`.
 *
 * Lo pinta el detalle de una actividad (`app/(app)/actividades/[id]/page.tsx`)
 * en su héroe, al pie de las cifras y fuera de las pestañas, y solo si hay
 * traza: una actividad sin GPS (rodillo, piscina) no deja hueco.
 *
 * DOS MODOS, según el puntero, decididos al montar:
 *  · Táctil (`pointer: coarse`): el mapa es una VISTA, sin arrastre ni pellizco,
 *    para que el dedo que pasa por encima siga desplazando la pantalla (Leaflet
 *    solo pone `touch-action: none` si el arrastre o el zoom táctil están
 *    activos). «Ampliar» abre el mismo mapa en una hoja con todo el gesto.
 *  · Ratón: arrastre y botones de zoom en el sitio; la rueda NO hace zoom (la
 *    rueda es para bajar por la página).
 *
 * El color de la traza es el de la disciplina (`--discipline-*`) y lo pone el
 * CSS (`mapa-del-recorrido.module.css`): una clase en la ruta de SVG pisa el
 * atributo `stroke` que escribe Leaflet, así que no hay que leer variables en JS.
 *
 * OJO al maquetar: la hoja (`Sheet`) se ancla con `position: absolute` al
 * primer antecesor posicionado, que tiene que ser el shell. Por eso el
 * envoltorio de aquí NO lleva `relative`: solo el lienzo, que no la contiene.
 */
import "leaflet/dist/leaflet.css";

import dynamic from "next/dynamic";
import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Maximize2 } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import type { LatLngBoundsExpression, LatLngTuple } from "leaflet";

import { decodificarPolilinea } from "@/lib/actividades/traza";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import styles from "./mapa-del-recorrido.module.css";

const MapContainer = dynamic(() => import("react-leaflet").then((m) => m.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import("react-leaflet").then((m) => m.TileLayer), { ssr: false });
const Polyline = dynamic(() => import("react-leaflet").then((m) => m.Polyline), { ssr: false });
const CircleMarker = dynamic(() => import("react-leaflet").then((m) => m.CircleMarker), { ssr: false });

const COLOR_DE_DISCIPLINA: Record<string, string> = {
  natacion: "var(--discipline-natacion)",
  ciclismo: "var(--discipline-ciclismo)",
  carrera: "var(--discipline-carrera)",
};

const CONSULTA_TACTIL = "(pointer: coarse)";

function suscribirPuntero(avisar: () => void) {
  const mq = window.matchMedia(CONSULTA_TACTIL);
  mq.addEventListener("change", avisar);
  return () => mq.removeEventListener("change", avisar);
}

/** ¿Puntero táctil? En el servidor se supone que sí: el modo quieto es el seguro. */
function useEsTactil(): boolean {
  return useSyncExternalStore(
    suscribirPuntero,
    () => window.matchMedia(CONSULTA_TACTIL).matches,
    () => true,
  );
}

function Mapa({ puntos, interactivo }: { puntos: LatLngTuple[]; interactivo: boolean }) {
  return (
    <MapContainer
      bounds={puntos as LatLngBoundsExpression}
      boundsOptions={{ padding: [20, 20] }}
      scrollWheelZoom={false}
      dragging={interactivo}
      touchZoom={interactivo}
      doubleClickZoom={interactivo}
      boxZoom={interactivo}
      keyboard={interactivo}
      zoomControl={interactivo}
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      <Polyline positions={puntos} pathOptions={{ className: styles.ruta, weight: 3, opacity: 1 }} />
      <CircleMarker center={puntos[0]} radius={4} pathOptions={{ className: styles.salida, weight: 2, fillOpacity: 1 }} />
      <CircleMarker
        center={puntos[puntos.length - 1]}
        radius={4}
        pathOptions={{ className: styles.llegada, weight: 2, fillOpacity: 1 }}
      />
    </MapContainer>
  );
}

export function MapaDelRecorrido({
  traza,
  disciplina,
  className,
}: {
  traza: string;
  /** `natacion`, `ciclismo`, `carrera` o `null` (la traza va en el color de marca). */
  disciplina: string | null;
  className?: string;
}) {
  const puntos = useMemo<LatLngTuple[]>(() => decodificarPolilinea(traza).map(([la, ln]) => [la, ln] as LatLngTuple), [traza]);
  const tactil = useEsTactil();
  const [ampliado, setAmpliado] = useState(false);
  if (puntos.length < 2) return null;
  const color = { "--color-ruta": (disciplina && COLOR_DE_DISCIPLINA[disciplina]) || "var(--color-brand)" } as CSSProperties;
  return (
    <div className={className} style={color} data-testid="mapa-del-recorrido">
      <div className={styles.lienzo} role="region" aria-label="Mapa del recorrido">
        {/* La `key` remonta el mapa si el modo cambia al hidratar: las opciones
            de `MapContainer` solo se leen al crearlo. */}
        <Mapa key={tactil ? "quieto" : "vivo"} puntos={puntos} interactivo={!tactil} />
        {tactil && (
          <button type="button" onClick={() => setAmpliado(true)} className={`vidrio-pastilla pulsable ${styles.ampliar}`}>
            <Maximize2 className="size-3.5" aria-hidden />
            Ampliar
          </button>
        )}
      </div>
      <Sheet open={ampliado} onClose={() => setAmpliado(false)} label="Mapa del recorrido" className={styles.hoja}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[color:var(--color-fg)]">Recorrido</h2>
          <button
            type="button"
            onClick={() => setAmpliado(false)}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-full pulsable",
              "text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
            )}
            aria-label="Cerrar el mapa"
          >
            <Icon name="cerrar" className="size-5" aria-hidden />
          </button>
        </div>
        <div className={styles.lienzoAmpliado}>
          <Mapa puntos={puntos} interactivo />
        </div>
      </Sheet>
    </div>
  );
}
