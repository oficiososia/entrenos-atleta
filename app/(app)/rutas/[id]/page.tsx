import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Route } from "lucide-react";

import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { requireAthlete } from "@/lib/auth";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { leerPrevisionDeLaRuta } from "@/lib/meteo/prevision-de-la-ruta";
import { DIAS_DE_PREVISION, dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { salidaPorDefecto } from "@/lib/meteo/salida-en-ruta";
import { kmDe, NOMBRE_DEL_DEPORTE } from "@/lib/rutas/mis-rutas";
import { leerRuta, leerVelocidadesHabituales } from "@/lib/rutas/rutas-queries";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { buttonClassName } from "@/components/ui/button-clases";
import { Icon } from "@/components/ui/icon";
import { DescargarGpx } from "@/components/rutas/descargar-gpx";
import { RutaDelDia } from "@/components/rutas/ruta-del-dia";
import styles from "@/components/rutas/mis-rutas.module.css";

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
    <Pantalla>
      <Cielo>
        <Page>
          <Suspense fallback={<Esperando />}>
            <LaRuta id={id} fecha={fecha} hoy={hoy} ahoraMs={ahora.getTime()} />
          </Suspense>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

function Volver() {
  return (
    <Link href="/rutas" transitionTypes={VOLVER} className={`pulsable ${styles.volver}`}>
      <Icon name="atras" className="size-5" aria-hidden />
      Mis rutas
    </Link>
  );
}

function Esperando() {
  return (
    <div className={styles.columna}>
      <header className={`cabecera-marca ${styles.cabecera}`}>
        <Volver />
        <div className="esqueleto h-10 w-3/4 rounded-[var(--radio-pequeno)]" aria-hidden />
      </header>
      <div className="esqueleto h-40 rounded-[var(--radio-tarjeta)]" aria-hidden />
      <div className="esqueleto h-96 rounded-[var(--radio-tarjeta)]" aria-hidden />
    </div>
  );
}

async function LaRuta({ id, fecha, hoy, ahoraMs }: { id: string; fecha: string; hoy: string; ahoraMs: number }) {
  const [lectura, velocidades] = await Promise.all([leerRuta(id), leerVelocidadesHabituales()]);
  if (lectura.estado === "ok" && !lectura.datos) notFound();
  if (lectura.estado !== "ok") {
    return (
      <div className={styles.columna}>
        <header className={`cabecera-marca ${styles.cabecera}`}>
          <Volver />
        </header>
        <p className={`vidrio ${styles.aviso}`}>
          {lectura.estado === "sin-tabla" ? "Aún no se pueden guardar rutas." : "No se ha podido leer la ruta."}
        </p>
      </div>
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
    <div className={styles.columna}>
      <header className={`cabecera-marca ${styles.cabecera}`}>
        <Volver />
        <h1 className={styles.titularRuta}>{ruta.nombre}</h1>
        <p className={styles.meta}>
          {NOMBRE_DEL_DEPORTE[ruta.deporte]} · {kmDe(ruta.largoM)}
          {ruta.subidaM > 0 ? ` · ${ruta.subidaM} m+` : ""}
          {ruta.enLineaRecta ? " · en línea recta" : ""}
        </p>
      </header>
      <div className={styles.acciones}>
        <DescargarGpx nombre={ruta.nombre} puntos={ruta.puntos} size="sm" />
        {!ruta.enLineaRecta && (
          <Link href={`/rutas/trazar?ruta=${ruta.id}`} className={buttonClassName({ variant: "outline", size: "sm" })}>
            <Route className="size-4" aria-hidden />
            Trazar de nuevo
          </Link>
        )}
      </div>
      <RutaDelDia
        ruta={ruta}
        fecha={fecha}
        dias={dias}
        salidaInicial={salidaPorDefecto(fecha, hoy, ahoraMs)}
        velocidadInicial={velocidades[ruta.deporte].kmh}
        prevision={prevision.ok ? prevision.prevision : null}
        ahoraMs={ahoraMs}
        atribucion={ATRIBUCION_OPEN_METEO_ENLACE}
      />
    </div>
  );
}
