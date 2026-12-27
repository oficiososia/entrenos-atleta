import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Flag, Route } from "lucide-react";

import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { requireAthlete } from "@/lib/auth";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { leerPrevisionDeLaRuta } from "@/lib/meteo/prevision-de-la-ruta";
import { DIAS_DE_PREVISION, dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { salidaPorDefecto } from "@/lib/meteo/salida-en-ruta";
import { kmDe, NOMBRE_DEL_DEPORTE } from "@/lib/rutas/mis-rutas";
import { leerRuta, leerVelocidadesHabituales } from "@/lib/rutas/rutas-queries";
import { FilaDeAjustes, GrupoDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { DescargarGpx } from "@/components/rutas/descargar-gpx";
import { RutaEsqueleto } from "@/components/rutas/esqueletos";
import { nombreCompartido } from "@/components/layout/transiciones";
import { CabeceraDeRuta, LienzoDeRutas } from "@/components/rutas/marco";
import { RutaDelDia } from "@/components/rutas/ruta-del-dia";
import { NotaDeRutas } from "@/components/rutas/seccion";

export const metadata: Metadata = { title: "Mis rutas" };

/**
 * UNA RUTA EN UN DÍA («Mis rutas», 18-nov-2026): la previsión por el camino a
 * la hora a la que pasas por cada tramo, la mejor hora para salir y los dos
 * sentidos. Aquí se lee la ruta, la velocidad en llano de sus últimas salidas
 * y la previsión de ESE día (UNA petición a Open-Meteo para toda la ruta,
 * `leerPrevisionDeLaRuta`); lo demás lo recalcula `RutaDelDia` en el cliente.
 *
 * En la URL, el id de la ruta y el día (`?dia=`, de hoy a hoy+6; fuera, hoy);
 * nunca coordenadas.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas, con «‹ Mis rutas» y el nombre de la ruta de título
 * (`CabeceraDeRuta`, dentro del `<Suspense>` porque el nombre llega con los
 * datos), y sus acciones como filas de un grupo bajo el mapa.
 */
export default async function RutaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dia?: string | string[] }>;
}) {
  const { id } = await params;
  const crudo = (await searchParams).dia;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const ahora = new Date();
  const hoy = enMadrid(ahora).fecha;
  const fecha = typeof crudo === "string" && dentroDeLaPrevision(crudo, hoy) ? crudo : hoy;
  if (crudo !== undefined && crudo !== fecha) redirect(`/rutas/${id}`);

  return (
    <LienzoDeRutas>
      <Suspense fallback={<Esperando />}>
        <LaRuta id={id} fecha={fecha} hoy={hoy} ahoraMs={ahora.getTime()} />
      </Suspense>
    </LienzoDeRutas>
  );
}

/** La cabecera sin el nombre (su hueco, en hueso) y la silueta de la ruta: lo mismo que pinta `loading.tsx`. */
function Esperando() {
  return (
    <>
      <CabeceraDeRuta titulo={null} />
      <RutaEsqueleto />
    </>
  );
}

async function LaRuta({ id, fecha, hoy, ahoraMs }: { id: string; fecha: string; hoy: string; ahoraMs: number }) {
  const [lectura, velocidades] = await Promise.all([leerRuta(id), leerVelocidadesHabituales()]);
  if (lectura.estado === "ok" && !lectura.datos) notFound();
  if (lectura.estado !== "ok") {
    return (
      <>
        <CabeceraDeRuta titulo="Ruta" />
        <NotaDeRutas>
          {lectura.estado === "sin-tabla" ? "Aún no se pueden guardar rutas." : "No se ha podido leer la ruta. Recarga la página."}
        </NotaDeRutas>
      </>
    );
  }
  const ruta = lectura.datos!;
  const prevision = await leerPrevisionDeLaRuta(ruta.puntos, fecha, hoy);
  if (!prevision.ok) console.error("[rutas] previsión", prevision.error);
  const dias = Array.from({ length: DIAS_DE_PREVISION }, (_, i) => {
    const f = sumarDias(hoy, i);
    return { fecha: f, href: `/rutas/${id}?dia=${f}` };
  });

  return (
    <>
      <CabeceraDeRuta
        titulo={ruta.nombre}
        viaja={nombreCompartido.ruta(ruta.id)}
        descripcion={
          <>
            {NOMBRE_DEL_DEPORTE[ruta.deporte]} · {kmDe(ruta.largoM)}
            {ruta.subidaM > 0 ? ` · ${ruta.subidaM} m+` : ""}
            {ruta.enLineaRecta ? " · en línea recta" : ""}
          </>
        }
      />
      <RutaDelDia
        ruta={ruta}
        fecha={fecha}
        dias={dias}
        salidaInicial={salidaPorDefecto(fecha, hoy, ahoraMs)}
        velocidadInicial={velocidades[ruta.deporte].kmh}
        prevision={prevision.ok ? prevision.prevision : null}
        ahoraMs={ahoraMs}
        atribucion={ATRIBUCION_OPEN_METEO_ENLACE}
        acciones={
          <GrupoDeAjustes id="ruta-acciones">
            <DescargarGpx nombre={ruta.nombre} puntos={ruta.puntos} variante="fila" />
            {!ruta.enLineaRecta && (
              <>
                <FilaDeAjustes href={`/rutas/trazar?ruta=${ruta.id}`} icono={Route} color="laton" titulo="Trazar de nuevo" />
                <FilaDeAjustes href={`/rutas/segmentos/nuevo?ruta=${ruta.id}`} icono={Flag} color="azul" titulo="Crear segmento" />
              </>
            )}
          </GrupoDeAjustes>
        }
      />
    </>
  );
}
