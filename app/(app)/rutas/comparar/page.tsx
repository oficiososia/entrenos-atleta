import { Suspense } from "react";
import type { Metadata } from "next";

import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { requireAthlete } from "@/lib/auth";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { leerPrevisionDeLaRuta } from "@/lib/meteo/prevision-de-la-ruta";
import { DIAS_DE_PREVISION, dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { salidaPorDefecto } from "@/lib/meteo/salida-en-ruta";
import { MAX_COMPARADAS, MIN_COMPARADAS } from "@/lib/rutas/mis-rutas";
import { leerMisRutas, leerRutas, leerVelocidadesHabituales } from "@/lib/rutas/rutas-queries";
import { CompararRutas, type RutaComparada } from "@/components/rutas/comparar-rutas";
import { CompararRutasEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeRuta } from "@/components/rutas/marco";
import { NotaDeRutas } from "@/components/rutas/seccion";

export const metadata: Metadata = { title: "Comparar rutas" };

/**
 * COMPARAR RUTAS de «Mis rutas»: de 2 a 4, el mismo día y la misma hora de
 * salida, una fila por ruta (`CompararRutas`). En la URL, el día (`?dia=`) y
 * los ids de las rutas (`?r=id,id`); nunca coordenadas. Sin `?r=`, las
 * `MIN_COMPARADAS` más recientes. Una petición a Open-Meteo por ruta (la misma
 * URL, y caché, que su detalle).
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas, con «‹ Mis rutas» (`MarcoDeRuta`).
 */
export default async function CompararRutasPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string | string[]; r?: string | string[] }>;
}) {
  const p = await searchParams;
  await requireAthlete();
  const ahora = new Date();
  const hoy = enMadrid(ahora).fecha;
  const fecha = typeof p.dia === "string" && dentroDeLaPrevision(p.dia, hoy) ? p.dia : hoy;
  const pedidas =
    typeof p.r === "string"
      ? [...new Set(p.r.split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x)))].slice(0, MAX_COMPARADAS)
      : null;

  return (
    <MarcoDeRuta titulo="Comparar rutas" descripcion="El mismo día y a la misma hora de salida, para ver cuál conviene.">
      <Suspense fallback={<CompararRutasEsqueleto />}>
        <LaComparativa fecha={fecha} hoy={hoy} ahoraMs={ahora.getTime()} pedidas={pedidas} />
      </Suspense>
    </MarcoDeRuta>
  );
}

async function LaComparativa({
  fecha,
  hoy,
  ahoraMs,
  pedidas,
}: {
  fecha: string;
  hoy: string;
  ahoraMs: number;
  pedidas: string[] | null;
}) {
  const [lista, velocidades] = await Promise.all([leerMisRutas(), leerVelocidadesHabituales()]);
  if (lista.estado !== "ok") {
    return (
      <NotaDeRutas>
        {lista.estado === "sin-tabla" ? "Aún no se pueden guardar rutas." : "No se han podido leer tus rutas. Recarga la página."}
      </NotaDeRutas>
    );
  }
  const ids = pedidas ?? lista.datos.slice(0, MIN_COMPARADAS).map((r) => r.id);
  const rutas = await leerRutas(ids);
  if (rutas.estado !== "ok") return <NotaDeRutas>No se han podido leer tus rutas. Recarga la página.</NotaDeRutas>;
  const comparadas: RutaComparada[] = await Promise.all(
    rutas.datos.map(async (ruta) => {
      const r = await leerPrevisionDeLaRuta(ruta.puntos, fecha, hoy);
      if (!r.ok) console.error("[rutas] previsión", ruta.id, r.error);
      return { ruta, prevision: r.ok ? r.prevision : null };
    }),
  );
  const elegidas = comparadas.map((c) => c.ruta.id).join(",");
  const dias = Array.from({ length: DIAS_DE_PREVISION }, (_, i) => {
    const f = sumarDias(hoy, i);
    return { fecha: f, href: `/rutas/comparar?dia=${f}${elegidas ? `&r=${elegidas}` : ""}` };
  });
  return (
    <CompararRutas
      todas={lista.datos}
      comparadas={comparadas}
      fecha={fecha}
      dias={dias}
      salidaInicial={salidaPorDefecto(fecha, hoy, ahoraMs)}
      velocidades={{ bici: velocidades.bici.kmh, carrera: velocidades.carrera.kmh }}
      atribucion={ATRIBUCION_OPEN_METEO_ENLACE}
    />
  );
}
