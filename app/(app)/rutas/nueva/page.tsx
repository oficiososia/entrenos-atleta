import type { Metadata } from "next";

import { requireAthlete } from "@/lib/auth";
import { MarcoDeRuta } from "@/components/rutas/marco";
import { ModosDeNuevaRuta } from "@/components/rutas/modos-de-nueva-ruta";
import { NuevaRuta } from "@/components/rutas/nueva-ruta";

export const metadata: Metadata = { title: "Nueva ruta" };

/**
 * AÑADIR UNA RUTA a «Mis rutas»: con un GPX o con sus pueblos de paso
 * (`?con=pueblos`), las dos formas que decidió el dueño el 18-nov-2026 (sin
 * conexión con Strava: se retiró el 24-oct por su licencia). El formulario es
 * `NuevaRuta`; aquí solo la cabecera y la elección de la forma, como enlaces.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas, con «‹ Mis rutas» (`MarcoDeRuta`).
 */
export default async function NuevaRutaPage({ searchParams }: { searchParams: Promise<{ con?: string | string[] }> }) {
  const modo = (await searchParams).con === "pueblos" ? "pueblos" : "gpx";
  await requireAthlete();
  return (
    <MarcoDeRuta titulo="Nueva ruta" descripcion={DESCRIPCION_DE_NUEVA_RUTA} extra={<ModosDeNuevaRuta actual={modo} />}>
      <NuevaRuta key={modo} modo={modo} />
    </MarcoDeRuta>
  );
}

/** La misma línea en `/rutas/nueva` y en `/rutas/trazar`: el selector de formas no se mueve al cambiar. */
const DESCRIPCION_DE_NUEVA_RUTA = "Con un GPX, con sus pueblos de paso o tocando puntos en el mapa.";
