import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Columns3, Map as IconoMapa, Plus, Route } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { MAX_RUTAS, MIN_COMPARADAS } from "@/lib/rutas/mis-rutas";
import { leerMisRutas } from "@/lib/rutas/rutas-queries";
import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { buttonClassName } from "@/components/ui/button-clases";
import { EmptyState } from "@/components/ui/empty-state";
import { ListaDeRutas } from "@/components/rutas/lista-de-rutas";
import styles from "@/components/rutas/mis-rutas.module.css";

export const metadata: Metadata = { title: "Mis rutas" };

/**
 * «MIS RUTAS» (decisión del dueño, 18-nov-2026): las rutas que el atleta
 * guarda (un GPX o sus pueblos de paso) para ver, un día, el tiempo por el
 * camino a la hora a la que pasa. Sección secundaria, sin pestaña: se llega
 * desde Ajustes (como Dónde entrenar), desde «Mis rutas» de El tiempo, desde
 * la tarjeta del tiempo de una sesión de bici o carrera en «Hoy» (con
 * `?dia=`, que pasa a cada ruta) y, en escritorio, desde «Más» de la barra
 * lateral.
 *
 * Aquí: la lista (`ListaDeRutas`, con renombrar y borrar), «Añadir una ruta»
 * (`/rutas/nueva`), «Comparar» (`/rutas/comparar`, con dos o más) y «Mapa»
 * (`/rutas/mapa`: todas sus salidas con GPS y sus rutas, fase 2). «Mapa» está
 * también sin rutas guardadas: sus salidas se ven igual.
 */
export default async function MisRutasPage({ searchParams }: { searchParams: Promise<{ dia?: string | string[] }> }) {
  const crudo = (await searchParams).dia;
  await requireAthlete();
  const hoy = enMadrid(new Date()).fecha;
  const fecha = typeof crudo === "string" && dentroDeLaPrevision(crudo, hoy) ? crudo : null;

  return (
    <Pantalla entrada="escalonada">
      <Cielo>
        <Page>
          <EntradaEscalonada className={styles.columna}>
            <header className={styles.cabecera}>
              <div>
                <VolverAAjustes />
                <h1 className={styles.titular}>Mis rutas</h1>
              </div>
            </header>
            <Suspense fallback={<div className="esqueleto h-48 rounded-[var(--radio-tarjeta)]" aria-hidden />}>
              <LasRutas fecha={fecha} />
            </Suspense>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

async function LasRutas({ fecha }: { fecha: string | null }) {
  const lectura = await leerMisRutas();
  if (lectura.estado !== "ok") {
    return (
      <p className={`vidrio ${styles.aviso}`}>
        {lectura.estado === "sin-tabla" ? "Aún no se pueden guardar rutas." : "No se han podido leer tus rutas."}
      </p>
    );
  }
  const rutas = lectura.datos;
  const anadir = (
    <Link href="/rutas/nueva" className={buttonClassName({ variant: "oro", size: "md" })}>
      <Plus className="size-5" aria-hidden />
      Añadir una ruta
    </Link>
  );
  const mapa = (
    <Link href="/rutas/mapa" className={buttonClassName({ variant: "outline", size: "md" })}>
      <IconoMapa className="size-5" aria-hidden />
      Mapa
    </Link>
  );
  if (rutas.length === 0) {
    return (
      <>
        <div className={styles.acciones}>{mapa}</div>
        <EmptyState icon={<Route className="size-6" aria-hidden />} title="Aún no tienes rutas" action={anadir} />
      </>
    );
  }
  return (
    <>
      <div className={styles.acciones}>
        {rutas.length < MAX_RUTAS && anadir}
        {rutas.length >= MIN_COMPARADAS && (
          <Link
            href={`/rutas/comparar${fecha ? `?dia=${fecha}` : ""}`}
            className={buttonClassName({ variant: "outline", size: "md" })}
          >
            <Columns3 className="size-5" aria-hidden />
            Comparar
          </Link>
        )}
        {mapa}
      </div>
      <ListaDeRutas rutas={rutas} fecha={fecha} />
    </>
  );
}
