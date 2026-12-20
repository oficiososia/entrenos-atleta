"use client";

import { Download } from "lucide-react";

import type { PuntoDeRuta } from "@/lib/rutas/forma-de-la-ruta";
import { ficheroGpx, gpxDelRecorrido } from "@/lib/rutas/trazar";
import { Button } from "@/components/ui/button";

/**
 * «GPX»: baja la ruta como fichero GPX para mandarla al reloj (Garmin Connect,
 * Coros, Suunto, Polar o Wahoo la importan como recorrido). Se hace EN EL
 * NAVEGADOR con los puntos que ya están en pantalla: no hay petición ni
 * enlace que lleve coordenadas.
 */
export function descargarGpx(nombre: string, puntos: readonly PuntoDeRuta[]) {
  const blob = new Blob([gpxDelRecorrido(nombre, puntos)], { type: "application/gpx+xml" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = ficheroGpx(nombre);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function DescargarGpx({
  nombre,
  puntos,
  className,
  size = "md",
}: {
  nombre: string;
  puntos: readonly PuntoDeRuta[];
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <Button type="button" variant="outline" size={size} className={className} disabled={puntos.length < 2} onClick={() => descargarGpx(nombre, puntos)}>
      <Download className="size-5" aria-hidden />
      GPX para el reloj
    </Button>
  );
}
