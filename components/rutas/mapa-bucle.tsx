"use client";

import "leaflet/dist/leaflet.css";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import type { LatLngBoundsExpression, LatLngTuple } from "leaflet";

/**
 * Dibuja un bucle generado. Espeja a `components/strava/activity-map.tsx` —
 * mismo patrón de carga, mismas teselas, mismo tratamiento del modo oscuro—
 * pero recibe las coordenadas ya decodificadas en vez de una polilínea de
 * Strava, porque estas rutas no vienen de Strava.
 *
 * Una ruta sin mapa no sirve de nada: el atleta no puede seguir una lista de
 * kilómetros.
 */

const MapContainer = dynamic(() => import("react-leaflet").then((m) => m.MapContainer), {
  ssr: false,
});
const TileLayer = dynamic(() => import("react-leaflet").then((m) => m.TileLayer), {
  ssr: false,
});
const Polyline = dynamic(() => import("react-leaflet").then((m) => m.Polyline), {
  ssr: false,
});
const CircleMarker = dynamic(() => import("react-leaflet").then((m) => m.CircleMarker), {
  ssr: false,
});
/**
 * Reencuadra el bucle cuando la ficha cambia de ancho. Va en su propio fichero
 * porque necesita `useMap()` —y con él un import estático de `react-leaflet`—,
 * que en el servidor revienta al tocar `document`. El porqué completo, allí.
 */
const AjusteDeTamano = dynamic(
  () => import("./ajuste-de-tamano").then((m) => m.AjusteDeTamano),
  { ssr: false },
);

/**
 * El ALTO del mapa, en un solo sitio.
 *
 * Se exporta porque los esqueletos de carga de `/tramos` lo necesitan y hasta
 * ahora se lo inventaban: `buscador-rutas.tsx` reservaba 280px y
 * `buscador-tramos.tsx` 260 para un mapa que medía 220. Eso es un salto de
 * maqueta de 40-60px al terminar de cargar, y existía YA EN MÓVIL. La regla es
 * la de siempre —un número de maqueta duplicado se desincroniza—, así que el
 * esqueleto no vuelve a copiar la cifra: importa esta constante.
 *
 * POR QUÉ PASA DE ALTURA FIJA A PROPORCIÓN. Leaflet encuadra con `fitBounds`
 * contra la dimensión LIMITANTE de la caja. Con 220px clavados de alto y un
 * contenedor que se ensancha manda siempre la altura: el bucle se queda pequeño
 * en el centro y los lados se llenan de teselas vacías. A 672px de ancho la
 * ficha ya iba a 3,05:1. Con la proporción, la caja crece con la columna y el
 * bucle sigue ocupándola entera.
 *
 * Los 16/10 no son un número de catálogo: son la proporción que la ficha YA
 * tiene en el móvil (358px de ancho útil ÷ 220 de alto = 1,627; 16/10 = 1,6).
 * O sea que de 640 para arriba la ficha no cambia de forma, solo de tamaño. Y
 * por debajo de 640 no se toca nada: ahí sigue el `h-[220px]` literal, que es
 * la línea base del móvil.
 */
export const ALTO_MAPA = "h-[220px] sm:h-auto sm:aspect-[16/10]";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribeColorScheme(onStoreChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

const getSnapshot = () =>
  typeof window !== "undefined" && window.matchMedia
    ? window.matchMedia(DARK_QUERY).matches
    : false;

export function MapaBucle({
  coords,
  className,
}: {
  coords: Array<[number, number]>;
  className?: string;
}) {
  const isDark = useSyncExternalStore(subscribeColorScheme, getSnapshot, () => false);
  if (coords.length < 2) return null;

  const posiciones = coords as LatLngTuple[];
  const salida = posiciones[0];

  return (
    <div className={`${ALTO_MAPA} w-full overflow-hidden rounded-lg ${className ?? ""}`}>
      <MapContainer
        bounds={posiciones as LatLngBoundsExpression}
        boundsOptions={{ padding: [16, 16] }}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        {/* Sin esto el mapa se queda con el tamaño que tenía al crearse: ni
            reajusta las teselas ni vuelve a encuadrar el bucle cuando la ficha
            cambia de ancho (rejilla que pasa de 2 a 3 columnas, ventana que se
            arrastra). Ver `ajuste-de-tamano.tsx`. */}
        <AjusteDeTamano bounds={posiciones as LatLngBoundsExpression} />
        <TileLayer
          url={
            isDark
              ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          }
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <Polyline
          positions={posiciones}
          pathOptions={{ color: "var(--color-brand)", weight: 4, opacity: 0.9 }}
        />
        {/* Un solo punto: en un bucle la salida y la meta son el mismo sitio,
            así que pintar dos marcadores encima sobraría. */}
        <CircleMarker
          center={salida}
          radius={6}
          pathOptions={{
            color: "var(--color-fg)",
            weight: 2,
            fillColor: "var(--color-success)",
            fillOpacity: 1,
          }}
        />
      </MapContainer>
    </div>
  );
}
