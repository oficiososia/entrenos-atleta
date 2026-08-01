"use client";

import "leaflet/dist/leaflet.css";

import dynamic from "next/dynamic";
import { useMemo, useSyncExternalStore } from "react";
import type { LatLngBoundsExpression, LatLngTuple, Map as LeafletMap } from "leaflet";

import { decodePolyline } from "@/lib/strava/polyline";

// react-leaflet no es SSR-safe: cargamos cada primitiva con ssr:false.
const MapContainer = dynamic(
  () => import("react-leaflet").then((m) => m.MapContainer),
  { ssr: false },
);
const TileLayer = dynamic(
  () => import("react-leaflet").then((m) => m.TileLayer),
  { ssr: false },
);
const Polyline = dynamic(
  () => import("react-leaflet").then((m) => m.Polyline),
  { ssr: false },
);
const CircleMarker = dynamic(
  () => import("react-leaflet").then((m) => m.CircleMarker),
  { ssr: false },
);

// Suscripción a `prefers-color-scheme` vía useSyncExternalStore: evita
// setState dentro de un efecto y es SSR-safe (snapshot de servidor = claro).
const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribeColorScheme(onStoreChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function getColorSchemeSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia(DARK_QUERY).matches;
}

function getColorSchemeServerSnapshot(): boolean {
  return false;
}

/**
 * Mapa real con Leaflet + OpenStreetMap tiles (o CartoDB Dark Matter en dark mode).
 * Mantiene la API anterior: <ActivityMap polyline={...} className?={...} />.
 */
export function ActivityMap({
  polyline,
  className,
}: {
  polyline: string | null | undefined;
  className?: string;
}) {
  const coords = useMemo<LatLngTuple[] | null>(() => {
    if (!polyline) return null;
    const pts = decodePolyline(polyline);
    if (pts.length < 2) return null;
    return pts.map(([lat, lng]) => [lat, lng] as LatLngTuple);
  }, [polyline]);

  const isDark = useSyncExternalStore(
    subscribeColorScheme,
    getColorSchemeSnapshot,
    getColorSchemeServerSnapshot,
  );

  if (!coords) return null;

  const bounds: LatLngBoundsExpression = coords;
  const start = coords[0];
  const end = coords[coords.length - 1];

  const tileUrl = isDark
    ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
    : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
  const attribution = isDark
    ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
    : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  return (
    <section
      className={
        "overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-sm " +
        (className ?? "")
      }
    >
      <div className="h-[320px] w-full">
        <MapContainer
          bounds={bounds}
          boundsOptions={{ padding: [20, 20] }}
          scrollWheelZoom={false}
          style={{ height: "100%", width: "100%" }}
          ref={(map: LeafletMap | null) => {
            // Fit a la ruta cuando el mapa se monta (por si bounds inicial falla).
            if (map && coords.length >= 2) {
              map.fitBounds(coords as LatLngBoundsExpression, {
                padding: [20, 20],
              });
            }
          }}
        >
          <TileLayer url={tileUrl} attribution={attribution} />
          {/* La ruta iba en el naranja de Strava (#FC4C02). Ese naranja ahora
              significa UNA sola cosa —«esto te lleva a Strava»— y un recorrido
              no es un enlace: es dato propio del atleta. Va al acento de
              marca.

              Leaflet acepta `var()` aquí porque su renderer SVG escribe el
              color como atributo de presentación (`path.setAttribute('stroke',
              options.color)`, leaflet-src.js:13322), y los atributos de
              presentación se resuelven como CSS. No hace falta
              `getComputedStyle`: además así el color sigue al tema solo. Esto
              dejaría de valer si el mapa pasara a `preferCanvas`/`L.canvas()`,
              donde el color va a `ctx.strokeStyle` y `var()` no resuelve. */}
          <Polyline
            positions={coords}
            pathOptions={{ color: "var(--color-brand)", weight: 4, opacity: 0.9 }}
          />
          {/* Inicio verde / fin rojo: el par de siempre en mapas de ruta.
              El fin era #0F172A, casi negro — invisible sobre las teselas
              oscuras del modo oscuro.

              El aro NO usa --color-surface: su trabajo es despegar el punto de
              las TESELAS, y las teselas cambian con el tema igual que la
              superficie. --color-fg es el único token que va en sentido
              contrario (tinta oscura sobre mapa claro, casi blanca sobre mapa
              oscuro). */}
          <CircleMarker
            center={start}
            radius={6}
            pathOptions={{
              color: "var(--color-fg)",
              weight: 2,
              fillColor: "var(--color-success)",
              fillOpacity: 1,
            }}
          />
          <CircleMarker
            center={end}
            radius={6}
            pathOptions={{
              color: "var(--color-fg)",
              weight: 2,
              fillColor: "var(--color-danger)",
              fillOpacity: 1,
            }}
          />
        </MapContainer>
      </div>
    </section>
  );
}
