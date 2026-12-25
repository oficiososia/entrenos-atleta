import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GitCompareArrows, Route, Timer } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { fechaDeTabla, masQueElMejor, medidasDelSegmento, reloj, resumenDePasos } from "@/lib/segmentos/resumen";
import { leerSegmento } from "@/lib/segmentos/segmentos-queries";
import k from "@/components/cuenta/ajustes.module.css";
import { ContenidoDeFila, FilaDeAjustes, GrupoDeAjustes, GruposDeAjustes, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import { LienzoDeRutas } from "@/components/rutas/marco";
import r from "@/components/rutas/rutas-ajustes.module.css";
import { CLASE_ICONO_DEL_VACIO, NotaDeRutas, SeccionDeRutas, VacioDeRutas } from "@/components/rutas/seccion";
import { CabeceraDelSegmento } from "@/components/segmentos/cabecera-del-segmento";
import { SegmentoEsqueleto } from "@/components/segmentos/esqueletos";
import { MapaDelSegmento } from "@/components/segmentos/mapa-del-segmento";
import { CabeceraDeSegmentos } from "@/components/segmentos/marco";
import { PerfilDelSegmento, TendenciaDeTiempos } from "@/components/segmentos/perfil-y-tendencia";
import { TablaDeTiempos } from "@/components/segmentos/tabla-de-tiempos";

export const metadata: Metadata = { title: "Mis segmentos" };

/**
 * LA FICHA DE UN SEGMENTO («Mis segmentos», 18-nov-2026): su mapa, su perfil,
 * el mejor tiempo y el último, la tendencia y la tabla «Tiempos» con cada vez
 * que el atleta lo ha recorrido.
 *
 * SOLO LEE (`leerSegmento`). Los tiempos se guardan al llegar cada actividad y
 * al crear el segmento; aquí solo se relanza la búsqueda si el atleta lo pide
 * en el ⋯ («Buscar otra vez») o con «Seguir buscando» si se quedó a medias.
 * El ⋯ también lo archiva (deja de medirse) y lo recupera. Uno de su
 * entrenador se ve igual, con SUS tiempos, y no se puede cambiar.
 *
 * En la URL, solo el id del segmento.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026), como la ficha de una ruta
 * (`app/(app)/rutas/[id]/page.tsx`): la cabecera de las subpantallas con
 * «‹ Segmentos» y el nombre de título (dentro del `<Suspense>`, porque llega
 * con los datos), el mapa en su caja lisa y, debajo, sus acciones, el mejor y
 * el último en filas de sus grupos, y el perfil, la tendencia y la tabla bajo
 * sus rótulos.
 */
export default async function SegmentoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const anoActual = Number(enMadrid(new Date()).fecha.slice(0, 4));

  return (
    <LienzoDeRutas>
      <Suspense fallback={<Esperando />}>
        <ElSegmento id={id} anoActual={anoActual} />
      </Suspense>
    </LienzoDeRutas>
  );
}

/** La cabecera sin el nombre (su hueco, en hueso) y la silueta de la ficha: lo mismo que pinta `loading.tsx`. */
function Esperando() {
  return (
    <>
      <CabeceraDeSegmentos titulo={null} />
      <SegmentoEsqueleto />
    </>
  );
}

async function ElSegmento({ id, anoActual }: { id: string; anoActual: number }) {
  const lectura = await leerSegmento(id);
  if (lectura.estado === "ok" && !lectura.datos) notFound();
  if (lectura.estado !== "ok") {
    return (
      <>
        <CabeceraDeSegmentos titulo="Segmento" />
        <NotaDeRutas>
          {lectura.estado === "sin-tabla" ? "Aún no se pueden guardar segmentos." : "No se ha podido leer el segmento. Recarga la página."}
        </NotaDeRutas>
      </>
    );
  }
  const { segmento, pasos } = lectura.datos!;
  const { mejor, ultimo, deltaS } = resumenDePasos(pasos);
  const mejorId = mejor ? (pasos.find((p) => p.actividadId === mejor.actividadId && p.inicioAt === mejor.inicioAt)?.id ?? null) : null;
  const ultimoEsElMejor = !!mejor && !!ultimo && mejor.actividadId === ultimo.actividadId && mejor.inicioAt === ultimo.inicioAt;

  return (
    <>
      <CabeceraDelSegmento
        id={segmento.id}
        nombre={segmento.nombre}
        medidas={medidasDelSegmento(segmento)}
        buscado={segmento.buscadoAt != null}
        archivado={segmento.archivadoAt != null}
        delEntrenador={segmento.delEntrenador}
      />
      <SeccionDeRutas id="segmento-mapa" ancha>
        <MapaDelSegmento puntos={segmento.puntos} deporte={segmento.deporte} nombre={segmento.nombre} />
      </SeccionDeRutas>

      <GruposDeAjustes>
        <GrupoDeAjustes id="segmento-acciones">
          <FilaDeAjustes href={`/rutas/trazar?segmento=${segmento.id}`} icono={Route} color="laton" titulo="Trazar un recorrido" />
          {pasos.length >= 2 && (
            <FilaDeAjustes href={`/rutas/segmentos/${segmento.id}/comparar`} icono={GitCompareArrows} color="azul" titulo="Comparar dos pasos" />
          )}
        </GrupoDeAjustes>

        {segmento.alturas && (
          <SeccionDeRutas id="segmento-perfil" titulo="Perfil">
            <div className={r.marco}>
              <PerfilDelSegmento segmento={segmento} />
            </div>
          </SeccionDeRutas>
        )}

        {pasos.length === 0 ? (
          <VacioDeRutas icono={<Timer className={CLASE_ICONO_DEL_VACIO} aria-hidden />} titulo="Aún sin tiempos">
            {segmento.buscadoAt
              ? "Ninguna de tus salidas guardadas pasa por aquí. Cuando una pase, su tiempo saldrá en esta ficha."
              : "Aún no se ha terminado de buscar en tus salidas guardadas."}
          </VacioDeRutas>
        ) : (
          <>
            <GrupoDeAjustes id="segmento-cifras" titulo="Mejor y último">
              <div className={k.fila}>
                <ContenidoDeFila
                  titulo="Mejor"
                  detalle={mejor ? fechaDeTabla(mejor.inicioAt) : undefined}
                  derecha={<span className={pf.cifra}>{mejor ? reloj(mejor.duracionS) : "—"}</span>}
                  chevron={false}
                />
              </div>
              <div className={k.fila}>
                <ContenidoDeFila
                  titulo="Último"
                  detalle={ultimo ? `${fechaDeTabla(ultimo.inicioAt, anoActual)}${ultimoEsElMejor || !deltaS ? "" : ` · ${masQueElMejor(deltaS)}`}` : undefined}
                  derecha={<span className={pf.cifra}>{ultimo ? reloj(ultimo.duracionS) : "—"}</span>}
                  chevron={false}
                />
              </div>
            </GrupoDeAjustes>
            {pasos.length >= 3 && (
              <SeccionDeRutas id="segmento-tendencia" titulo="Tendencia">
                <div className={r.marco}>
                  <TendenciaDeTiempos pasos={pasos} mejorId={mejorId} />
                </div>
              </SeccionDeRutas>
            )}
            <SeccionDeRutas id="segmento-tiempos" titulo={`Tiempos · ${pasos.length}`}>
              <TablaDeTiempos pasos={pasos} deporte={segmento.deporte} mejorId={mejorId} />
            </SeccionDeRutas>
          </>
        )}
      </GruposDeAjustes>
    </>
  );
}
