"use client";

import "leaflet/dist/leaflet.css";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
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

  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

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
          <Polyline
            positions={coords}
            pathOptions={{ color: "#FC4C02", weight: 4, opacity: 0.9 }}
          />
          <CircleMarker
            center={start}
            radius={6}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
              fillColor: "#10B981",
              fillOpacity: 1,
            }}
          />
          <CircleMarker
            center={end}
            radius={6}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
              fillColor: "#0F172A",
              fillOpacity: 1,
            }}
          />
        </MapContainer>
      </div>
    </section>
  );
}
