import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Flag, Plus } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { LIMITES_DE_SEGMENTO } from "@/lib/segmentos/segmento";
import { leerMisSegmentos } from "@/lib/segmentos/segmentos-queries";
import { CLASE_FILA, CLASE_PIE, GrupoDeAjustes, GruposDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { buttonClassName } from "@/components/ui/button-clases";
import { ListaDeSegmentosEsqueleto } from "@/components/rutas/esqueletos";
import { FilasDeSegmentos } from "@/components/rutas/filas-de-segmentos";
import { MarcoDeMisRutas } from "@/components/rutas/marco";
import { CLASE_ICONO_DEL_VACIO, NotaDeRutas, VacioDeRutas } from "@/components/rutas/seccion";
import r from "@/components/rutas/rutas-ajustes.module.css";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mis segmentos" };

/**
 * «MIS SEGMENTOS» (decisión del dueño, 18-nov-2026;
 * `docs/specs/mis-rutas/MIS-SEGMENTOS.md` en entrenos-online): los trozos de
 * terreno que el atleta guarda de sus propias salidas (una cuesta, una recta,
 * la vuelta a un circuito) y el tiempo de cada vez que los recorre. Es la
 * tercera sección de «Mis rutas» (Rutas · Mapa · Segmentos).
 *
 * Aquí: «Crear un segmento» (`/rutas/segmentos/nuevo`) y la lista
 * (`FilasDeSegmentos`). SOLO SE LEE: los tiempos se miden al llegar cada
 * actividad y al crear un segmento, nunca al abrir esta pantalla.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas (`MarcoDeMisRutas`) y una lista agrupada. Vive en el grupo
 * `(inicio)` con su `loading.tsx` para que esa silueta no salga en la ficha de
 * un segmento ni en «Crear segmento».
 *
 * PRIVACIDAD: un segmento dice por dónde entrena. Son del propio atleta; nada
 * de aquí va al grupo.
 */
export default async function MisSegmentosPage() {
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const anoActual = Number(enMadrid(new Date()).fecha.slice(0, 4));

  return (
    <MarcoDeMisRutas seccion="segmentos">
      <Suspense fallback={<ListaDeSegmentosEsqueleto />}>
        <LosSegmentos anoActual={anoActual} />
      </Suspense>
    </MarcoDeMisRutas>
  );
}

async function LosSegmentos({ anoActual }: { anoActual: number }) {
  const lectura = await leerMisSegmentos();
  if (lectura.estado !== "ok") {
    return (
      <NotaDeRutas>
        {lectura.estado === "sin-tabla" ? "Aún no se pueden guardar segmentos." : "No se han podido leer tus segmentos. Recarga la página."}
      </NotaDeRutas>
    );
  }
  const segmentos = lectura.datos;
  if (segmentos.length === 0) {
    return (
      <VacioDeRutas
        icono={<Flag className={CLASE_ICONO_DEL_VACIO} aria-hidden />}
        titulo="Aún no tienes segmentos"
        accion={
          <Link href="/rutas/segmentos/nuevo" className={buttonClassName({ variant: "oro", size: "lg" })}>
            <Plus className="size-5" aria-hidden />
            Crear desde una actividad
          </Link>
        }
      >
        Un segmento es un trozo de una salida tuya (una cuesta, una recta, la vuelta a un circuito). Guárdalo y verás tu
        tiempo cada vez que pases por él.
      </VacioDeRutas>
    );
  }
  const lleno = segmentos.length >= LIMITES_DE_SEGMENTO.porAtleta;
  return (
    <GruposDeAjustes>
      {!lleno && (
        <GrupoDeAjustes id="segmentos-acciones">
          <Link href="/rutas/segmentos/nuevo" data-color="laton" className={CLASE_FILA}>
            <Plus className={f.icono} aria-hidden />
            <span className={f.texto}>
              <span className={cn(f.titulo, r.acento)}>Crear un segmento</span>
            </span>
          </Link>
        </GrupoDeAjustes>
      )}
      <FilasDeSegmentos segmentos={segmentos} anoActual={anoActual} />
      {lleno && <p className={CLASE_PIE}>Tienes {LIMITES_DE_SEGMENTO.porAtleta} segmentos, el máximo.</p>}
    </GruposDeAjustes>
  );
}
