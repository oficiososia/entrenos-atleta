import type { Metadata } from "next";
import Link from "next/link";

import { requireAthlete } from "@/lib/auth";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";
import { NuevaRuta } from "@/components/rutas/nueva-ruta";
import styles from "@/components/rutas/mis-rutas.module.css";

export const metadata: Metadata = { title: "Nueva ruta" };

/**
 * AÑADIR UNA RUTA a «Mis rutas»: con un GPX o con sus pueblos de paso
 * (`?con=pueblos`), las dos formas que decidió el dueño el 18-nov-2026 (sin
 * conexión con Strava: se retiró el 24-oct por su licencia). El formulario es
 * `NuevaRuta`; aquí solo la cabecera y la elección de la forma, como enlaces.
 */
export default async function NuevaRutaPage({ searchParams }: { searchParams: Promise<{ con?: string | string[] }> }) {
  const modo = (await searchParams).con === "pueblos" ? "pueblos" : "gpx";
  await requireAthlete();
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={styles.columna}>
            <header className={styles.cabecera}>
              <Link href="/rutas" transitionTypes={VOLVER} className={`pulsable ${styles.volver}`}>
                <Icon name="atras" className="size-5" aria-hidden />
                Mis rutas
              </Link>
              <h1 className={styles.titular}>Nueva ruta</h1>
            </header>
            <SelectorSegmentadoDeEnlaces
              etiqueta="Cómo"
              valor={modo}
              opciones={[
                { id: "gpx", etiqueta: "GPX", href: "/rutas/nueva" },
                { id: "pueblos", etiqueta: "Pueblos de paso", href: "/rutas/nueva?con=pueblos" },
              ]}
            />
            <NuevaRuta key={modo} modo={modo} />
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
