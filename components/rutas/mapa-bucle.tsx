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
    <div className={`h-[220px] w-full overflow-hidden rounded-lg ${className ?? ""}`}>
      <MapContainer
        bounds={posiciones as LatLngBoundsExpression}
        boundsOptions={{ padding: [16, 16] }}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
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
