import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { requireAthlete } from "@/lib/auth";
import { MAX_COMPARADOS, MIN_COMPARADOS } from "@/lib/meteo/comparativa";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { DIAS_DE_PREVISION, dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { leerMisSitios } from "@/lib/meteo/sitios-queries";
import { leerComparativa } from "@/lib/meteo/tiempo-del-dia";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { CieloDeFondo } from "@/components/meteo/cielo";
import { Comparador, type SitioComparable } from "@/components/meteo/comparador";
import styles from "@/components/meteo/vista-del-tiempo.module.css";

export const metadata: Metadata = { title: "Comparar sitios" };

/**
 * COMPARAR UNA RUTA (decisión del 1-nov-2026, encargo 5): de 2 a 4 sitios
 * —guardados o buscados— en un día de la previsión, en una tabla: dónde y
 * cuándo llueve. Se llega desde «Comparar» de la vista «El tiempo».
 *
 * La primera tabla se pinta aquí, con los primeros sitios guardados (hasta
 * `MAX_COMPARADOS`); lo demás lo cambia el `Comparador` en el cliente. En la
 * URL solo va el día (hoy..hoy+6; fuera, a hoy); los sitios, nunca.
 *
 * Con el estilo de «El tiempo» (encargo 6, 2-nov-2026): sobre un cielo de día
 * despejado (son varios sitios: no hay UN cielo que pintar).
 */
export default async function CompararPage({ params }: { params: Promise<{ fecha: string }> }) {
  const { fecha } = await params;
  await requireAthlete();
  const hoy = enMadrid(new Date()).fecha;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !dentroDeLaPrevision(fecha, hoy)) redirect(`/tiempo/comparar/${hoy}`);

  const { sitios } = await leerMisSitios();
  const guardados: SitioComparable[] = sitios.map((s) => ({ clave: s.id, nombre: s.nombre, lat: s.lat, lon: s.lon, guardado: true }));
  const seleccion = guardados.slice(0, MAX_COMPARADOS);
  const inicial = seleccion.length >= MIN_COMPARADOS ? await leerComparativa({ sitios: seleccion, fecha }) : null;

  return (
    <Pantalla>
      <CieloDeFondo cielo={{ estado: "despejado", momento: "dia" }}>
        <div className={styles.barra}>
          <Link href={`/tiempo/${fecha}`} transitionTypes={VOLVER} className={`pulsable ${styles.volver}`}>
            <Icon name="atras" className="size-5" aria-hidden />
            El tiempo
          </Link>
        </div>
        <h1 className={styles.compararTitulo}>Comparar sitios</h1>
        <Comparador
          guardados={guardados}
          fechas={Array.from({ length: DIAS_DE_PREVISION }, (_, i) => sumarDias(hoy, i))}
          fechaInicial={fecha}
          seleccionInicial={seleccion}
          inicial={inicial}
          atribucion={ATRIBUCION_OPEN_METEO_ENLACE}
        />
      </CieloDeFondo>
    </Pantalla>
  );
}
