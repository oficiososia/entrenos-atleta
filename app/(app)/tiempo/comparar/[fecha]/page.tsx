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
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { Comparador, type SitioComparable } from "@/components/meteo/comparador";

export const metadata: Metadata = { title: "Comparar sitios" };

/**
 * COMPARAR UNA RUTA (decisión del 1-nov-2026, encargo 5): de 2 a 4 sitios
 * —guardados o buscados— en un día de la previsión, en una tabla: dónde y
 * cuándo llueve. Se llega desde «Comparar» de la vista «El tiempo».
 *
 * La primera tabla se pinta aquí, con los primeros sitios guardados (hasta
 * `MAX_COMPARADOS`); lo demás lo cambia el `Comparador` en el cliente. En la
 * URL solo va el día (hoy..hoy+6; fuera, a hoy); los sitios, nunca.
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
      <Page>
        <Link
          href={`/tiempo/${fecha}`}
          transitionTypes={VOLVER}
          className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radius-md)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg-muted)] pulsable hover:text-[color:var(--color-fg)]"
        >
          <Icon name="atras" className="size-5" aria-hidden />
          El tiempo
        </Link>
        <h1 className="mb-4 text-[length:var(--fs-8)] leading-tight font-bold tracking-[-0.025em] text-[color:var(--color-fg)]">
          Comparar sitios
        </h1>
        <Comparador
          guardados={guardados}
          fechas={Array.from({ length: DIAS_DE_PREVISION }, (_, i) => sumarDias(hoy, i))}
          fechaInicial={fecha}
          seleccionInicial={seleccion}
          inicial={inicial}
          atribucion={ATRIBUCION_OPEN_METEO_ENLACE}
        />
      </Page>
    </Pantalla>
  );
}
