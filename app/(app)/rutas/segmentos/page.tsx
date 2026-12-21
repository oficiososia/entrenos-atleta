import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Flag, Plus } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { LIMITES_DE_SEGMENTO } from "@/lib/segmentos/segmento";
import { leerMisSegmentos } from "@/lib/segmentos/segmentos-queries";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { buttonClassName } from "@/components/ui/button-clases";
import { EmptyState } from "@/components/ui/empty-state";
import { SeccionesDeMisRutas } from "@/components/rutas/secciones-de-mis-rutas";
import { ListaDeSegmentos } from "@/components/segmentos/lista-de-segmentos";
import styles from "@/components/rutas/mis-rutas.module.css";

export const metadata: Metadata = { title: "Mis segmentos" };

/**
 * «MIS SEGMENTOS» (decisión del dueño, 18-nov-2026;
 * `docs/specs/mis-rutas/MIS-SEGMENTOS.md` en entrenos-online): los trozos de
 * terreno que el atleta guarda de sus propias salidas (una cuesta, una recta,
 * la vuelta a un circuito) y el tiempo de cada vez que los recorre. Es la
 * tercera sección de «Mis rutas» (Rutas · Mapa · Segmentos).
 *
 * Aquí: la lista (`ListaDeSegmentos`) y «Crear» (`/rutas/segmentos/nuevo`).
 * SOLO SE LEE: los tiempos se miden al llegar cada actividad y al crear un
 * segmento, nunca al abrir esta pantalla.
 *
 * PRIVACIDAD: un segmento dice por dónde entrena. Son del propio atleta; nada
 * de aquí va al grupo.
 */
export default async function MisSegmentosPage() {
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const anoActual = Number(enMadrid(new Date()).fecha.slice(0, 4));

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
            <SeccionesDeMisRutas actual="segmentos" />
            <Suspense fallback={<div className="esqueleto h-48 rounded-[var(--radio-tarjeta)]" aria-hidden />}>
              <LosSegmentos anoActual={anoActual} />
            </Suspense>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

async function LosSegmentos({ anoActual }: { anoActual: number }) {
  const lectura = await leerMisSegmentos();
  if (lectura.estado !== "ok") {
    return (
      <p className={`vidrio ${styles.aviso}`}>
        {lectura.estado === "sin-tabla" ? "Aún no se pueden guardar segmentos." : "No se han podido leer tus segmentos."}
      </p>
    );
  }
  const segmentos = lectura.datos;
  const crear = (
    <Link href="/rutas/segmentos/nuevo" className={buttonClassName({ variant: "oro", size: "md" })}>
      <Plus className="size-5" aria-hidden />
      {segmentos.length === 0 ? "Crear desde una actividad" : "Crear"}
    </Link>
  );
  if (segmentos.length === 0) {
    return <EmptyState icon={<Flag className="size-6" aria-hidden />} title="Aún no tienes segmentos" action={crear} />;
  }
  return (
    <>
      {segmentos.length < LIMITES_DE_SEGMENTO.porAtleta && <div className={styles.acciones}>{crear}</div>}
      <ListaDeSegmentos segmentos={segmentos} anoActual={anoActual} />
    </>
  );
}
