import { Suspense } from "react";
import type { Metadata } from "next";
import { MapPinned } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { leerElMapaDeMisRutas } from "@/lib/rutas/trazas-queries";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { EmptyState } from "@/components/ui/empty-state";
import { MapaDeMisEntrenos } from "@/components/rutas/mapa-de-mis-entrenos";
import { SeccionesDeMisRutas } from "@/components/rutas/secciones-de-mis-rutas";
import estilosDelMapa from "@/components/rutas/mapa-de-rutas.module.css";
import styles from "@/components/rutas/mis-rutas.module.css";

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
 * PRIVACIDAD: el mapa dice dónde vive. Es del propio atleta; no hay forma de
 * compartirlo y nada de aquí va al grupo.
 */
export default async function MapaDeMisRutasPage() {
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const hoy = enMadrid(new Date()).fecha;

  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={styles.columna}>
            <header className={`cabecera-marca ${styles.cabecera}`}>
              <div>
                <VolverAAjustes />
                <h1 className={styles.titular}>Mis rutas</h1>
              </div>
            </header>
            <SeccionesDeMisRutas actual="mapa" />
            <Suspense fallback={<div className={`esqueleto ${estilosDelMapa.esqueleto}`} aria-hidden />}>
              <ElMapa hoy={hoy} />
            </Suspense>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

async function ElMapa({ hoy }: { hoy: string }) {
  const lectura = await leerElMapaDeMisRutas();
  if (lectura.estado !== "ok") {
    return <p className={`vidrio ${styles.aviso}`}>No se han podido leer tus salidas.</p>;
  }
  if (lectura.salidas.length === 0 && lectura.rutas.length === 0 && lectura.segmentos.length === 0) {
    return <EmptyState icon={<MapPinned className="size-6" aria-hidden />} title="Aún no hay salidas con GPS" />;
  }
  return <MapaDeMisEntrenos salidas={lectura.salidas} rutas={lectura.rutas} segmentos={lectura.segmentos} hoy={hoy} />;
}
