import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MapPinned, Plus } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { leerElMapaDeMisRutas } from "@/lib/rutas/trazas-queries";
import { buttonClassName } from "@/components/ui/button-clases";
import { MapaGrandeEsqueleto } from "@/components/rutas/esqueletos";
import { MapaDeMisEntrenos } from "@/components/rutas/mapa-de-mis-entrenos";
import { MarcoDeMisRutas } from "@/components/rutas/marco";
import { CLASE_ICONO_DEL_VACIO, NotaDeRutas, VacioDeRutas } from "@/components/rutas/seccion";

export const metadata: Metadata = { title: "Mapa de mis rutas" };

/**
 * EL MAPA DE «MIS RUTAS» (fase 2, 18-nov-2026;
 * `docs/specs/mis-rutas/FASE2-MAPA-3D.md` en entrenos-online): todas las
 * salidas del atleta con GPS a la vez y, encima, sus rutas guardadas y sus
 * segmentos. Es la
 * segunda sección de «Mis rutas» (`SeccionesDeMisRutas`: Rutas · Mapa ·
 * Segmentos). Va en su propia ruta, y no encima de la lista, para que `/rutas`
 * —a la que se entra a mirar el tiempo de una ruta— no cargue el mapa ni lea
 * las trazas.
 *
 * Aquí solo se lee (`leerElMapaDeMisRutas`); lo que se ve y se toca es
 * `MapaDeMisEntrenos`. En la URL no va nada: ni coordenadas ni filtros.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas (`MarcoDeMisRutas`); el mapa, en su marco liso.
 *
 * PRIVACIDAD: el mapa dice dónde vive. Es del propio atleta; no hay forma de
 * compartirlo y nada de aquí va al grupo.
 */
export default async function MapaDeMisRutasPage() {
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const hoy = enMadrid(new Date()).fecha;

  return (
    <MarcoDeMisRutas seccion="mapa">
      <Suspense fallback={<MapaGrandeEsqueleto etiqueta="Cargando el mapa…" />}>
        <ElMapa hoy={hoy} />
      </Suspense>
    </MarcoDeMisRutas>
  );
}

async function ElMapa({ hoy }: { hoy: string }) {
  const lectura = await leerElMapaDeMisRutas();
  if (lectura.estado !== "ok") {
    return <NotaDeRutas>No se han podido leer tus salidas. Recarga la página.</NotaDeRutas>;
  }
  if (lectura.salidas.length === 0 && lectura.rutas.length === 0 && lectura.segmentos.length === 0) {
    return (
      <VacioDeRutas
        icono={<MapPinned className={CLASE_ICONO_DEL_VACIO} aria-hidden />}
        titulo="Aún no hay salidas con GPS"
        accion={
          <Link href="/rutas/nueva" className={buttonClassName({ variant: "oro", size: "lg" })}>
            <Plus className="size-5" aria-hidden />
            Añadir una ruta
          </Link>
        }
      >
        Aquí verás en un mapa todas tus salidas con recorrido, tus rutas guardadas y tus segmentos. Saldrán solas cuando
        llegue tu primera salida con GPS, o al guardar una ruta.
      </VacioDeRutas>
    );
  }
  return <MapaDeMisEntrenos salidas={lectura.salidas} rutas={lectura.rutas} segmentos={lectura.segmentos} hoy={hoy} />;
}
