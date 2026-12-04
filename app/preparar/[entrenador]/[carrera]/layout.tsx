import type { Metadata } from "next";
import type { ReactNode } from "react";

import { direccionConfigurada } from "@/lib/direccion-publica";
import { leerDatosParaCompartir } from "@/lib/preparacion-carrera/compartir/datos";
import { textosParaCompartir } from "@/lib/preparacion-carrera/compartir/textos";

/**
 * Los METADATOS PARA COMPARTIR de `/preparar/<entrenador>/<carrera>`: título y
 * descripción de la vista previa (Open Graph y X) con la carrera, su fecha, su
 * ciudad y el entrenador. La imagen la pone `opengraph-image.tsx` de esta
 * carpeta. El `title` de la pestaña sigue siendo el de la página (se fusionan);
 * sin indexar, como ella. Apagado o desconocido: nada (el proxy y la página ya dan el 404).
 */

export async function generateMetadata({ params }: { params: Promise<{ entrenador: string; carrera: string }> }): Promise<Metadata> {
  const { entrenador, carrera } = await params;
  const d = await leerDatosParaCompartir(entrenador, carrera);
  if (!d) return { robots: { index: false, follow: false } };
  const t = textosParaCompartir(d);
  const base = direccionConfigurada();
  const url = `/preparar/${entrenador}/${carrera}`;
  return {
    ...(base ? { metadataBase: new URL(base) } : {}),
    description: t.descripcion,
    robots: { index: false, follow: false },
    openGraph: { type: "website", locale: "es_ES", siteName: "Nexo", url, title: t.titulo, description: t.descripcion },
    twitter: { card: "summary_large_image", title: t.titulo, description: t.descripcion },
  };
}

export default function LayoutDeLaCarrera({ children }: { children: ReactNode }) {
  return children;
}
