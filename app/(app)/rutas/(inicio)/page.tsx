import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Columns3, Plus, Route } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { MAX_RUTAS, MIN_COMPARADAS } from "@/lib/rutas/mis-rutas";
import { leerMisRutas } from "@/lib/rutas/rutas-queries";
import { CLASE_FILA, GrupoDeAjustes, GruposDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { buttonClassName } from "@/components/ui/button-clases";
import { ListaDeRutasEsqueleto } from "@/components/rutas/esqueletos";
import { ListaDeRutas } from "@/components/rutas/lista-de-rutas";
import { MarcoDeMisRutas } from "@/components/rutas/marco";
import { CLASE_ICONO_DEL_VACIO, NotaDeRutas, VacioDeRutas } from "@/components/rutas/seccion";
import r from "@/components/rutas/rutas-ajustes.module.css";
import { cn } from "@/lib/utils";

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
 * Es la primera de las tres secciones de «Mis rutas» (`SeccionesDeMisRutas`:
 * Rutas · Mapa · Segmentos; el mapa y los segmentos se ven igual sin rutas
 * guardadas). Aquí: «Añadir una ruta» (`/rutas/nueva`), «Comparar rutas»
 * (`/rutas/comparar`, con dos o más) y la lista (`ListaDeRutas`, con renombrar
 * y borrar).
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas (`MarcoDeMisRutas`) y listas agrupadas. Vive en el grupo
 * `(inicio)` con su `loading.tsx` para que esa silueta valga SOLO para
 * `/rutas` y no para las pantallas que cuelgan de ella.
 */
export default async function MisRutasPage({ searchParams }: { searchParams: Promise<{ dia?: string | string[] }> }) {
  const crudo = (await searchParams).dia;
  await requireAthlete();
  const hoy = enMadrid(new Date()).fecha;
  const fecha = typeof crudo === "string" && dentroDeLaPrevision(crudo, hoy) ? crudo : null;

  return (
    <MarcoDeMisRutas seccion="rutas" dia={fecha}>
      <Suspense fallback={<ListaDeRutasEsqueleto />}>
        <LasRutas fecha={fecha} />
      </Suspense>
    </MarcoDeMisRutas>
  );
}

async function LasRutas({ fecha }: { fecha: string | null }) {
  const lectura = await leerMisRutas();
  if (lectura.estado !== "ok") {
    return (
      <NotaDeRutas>
        {lectura.estado === "sin-tabla" ? "Aún no se pueden guardar rutas." : "No se han podido leer tus rutas. Recarga la página."}
      </NotaDeRutas>
    );
  }
  const rutas = lectura.datos;
  if (rutas.length === 0) {
    return (
      <VacioDeRutas
        icono={<Route className={CLASE_ICONO_DEL_VACIO} aria-hidden />}
        titulo="Aún no tienes rutas"
        accion={
          <Link href="/rutas/nueva" className={buttonClassName({ variant: "oro", size: "lg" })}>
            <Plus className="size-5" aria-hidden />
            Añadir una ruta
          </Link>
        }
      >
        Guarda una ruta con un GPX, con sus pueblos de paso o trazándola en el mapa, y verás el tiempo que hará por el
        camino a la hora a la que pases.
      </VacioDeRutas>
    );
  }
  const llena = rutas.length >= MAX_RUTAS;
  const comparables = rutas.length >= MIN_COMPARADAS;
  return (
    <GruposDeAjustes>
      {(!llena || comparables) && (
        <GrupoDeAjustes id="rutas-acciones">
          {!llena && (
            <Link href="/rutas/nueva" data-color="laton" className={CLASE_FILA}>
              <Plus className={f.icono} aria-hidden />
              <span className={f.texto}>
                <span className={cn(f.titulo, r.acento)}>Añadir una ruta</span>
              </span>
            </Link>
          )}
          {comparables && (
            <Link href={`/rutas/comparar${fecha ? `?dia=${fecha}` : ""}`} data-color="noche" className={CLASE_FILA}>
              <Columns3 className={f.icono} aria-hidden />
              <span className={f.texto}>
                <span className={f.titulo}>Comparar rutas</span>
              </span>
              <ChevronRight className={f.chevron} strokeWidth={2.5} aria-hidden />
            </Link>
          )}
        </GrupoDeAjustes>
      )}
      <ListaDeRutas
        rutas={rutas}
        fecha={fecha}
        pie={llena ? `Tienes ${MAX_RUTAS} rutas, el máximo. Borra una para añadir otra.` : undefined}
      />
    </GruposDeAjustes>
  );
}
