import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GitCompareArrows, Route } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { fechaDeTabla, masQueElMejor, medidasDelSegmento, reloj, resumenDePasos } from "@/lib/segmentos/resumen";
import { leerSegmento } from "@/lib/segmentos/segmentos-queries";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { buttonClassName } from "@/components/ui/button-clases";
import { CifraClave, CifrasClave } from "@/components/ui/cifra-clave";
import { Icon } from "@/components/ui/icon";
import { CabeceraDelSegmento } from "@/components/segmentos/cabecera-del-segmento";
import { MapaDelSegmento } from "@/components/segmentos/mapa-del-segmento";
import { PerfilDelSegmento, TendenciaDeTiempos } from "@/components/segmentos/perfil-y-tendencia";
import { TablaDeTiempos } from "@/components/segmentos/tabla-de-tiempos";
import rutas from "@/components/rutas/mis-rutas.module.css";
import styles from "@/components/segmentos/segmentos.module.css";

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
 */
export default async function SegmentoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const anoActual = Number(enMadrid(new Date()).fecha.slice(0, 4));

  return (
    <Pantalla>
      <Cielo>
        <Page>
          <Suspense fallback={<Esperando />}>
            <ElSegmento id={id} anoActual={anoActual} />
          </Suspense>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

function Volver() {
  return (
    <Link href="/rutas/segmentos" transitionTypes={VOLVER} className={`pulsable ${rutas.volver}`}>
      <Icon name="atras" className="size-5" aria-hidden />
      Segmentos
    </Link>
  );
}

function Esperando() {
  return (
    <div className={rutas.columna}>
      <header className={rutas.cabecera}>
        <Volver />
        <div className="esqueleto h-10 w-3/4 rounded-[var(--radio-pequeno)]" aria-hidden />
      </header>
      <div className="esqueleto h-64 rounded-[var(--radio-tarjeta)]" aria-hidden />
      <div className="esqueleto h-96 rounded-[var(--radio-tarjeta)]" aria-hidden />
    </div>
  );
}

async function ElSegmento({ id, anoActual }: { id: string; anoActual: number }) {
  const lectura = await leerSegmento(id);
  if (lectura.estado === "ok" && !lectura.datos) notFound();
  if (lectura.estado !== "ok") {
    return (
      <div className={rutas.columna}>
        <header className={rutas.cabecera}>
          <Volver />
        </header>
        <p className={`vidrio ${rutas.aviso}`}>
          {lectura.estado === "sin-tabla" ? "Aún no se pueden guardar segmentos." : "No se ha podido leer el segmento."}
        </p>
      </div>
    );
  }
  const { segmento, pasos } = lectura.datos!;
  const { mejor, ultimo, deltaS } = resumenDePasos(pasos);
  const mejorId = mejor ? (pasos.find((p) => p.actividadId === mejor.actividadId && p.inicioAt === mejor.inicioAt)?.id ?? null) : null;
  const ultimoEsElMejor = !!mejor && !!ultimo && mejor.actividadId === ultimo.actividadId && mejor.inicioAt === ultimo.inicioAt;

  return (
    <div className={rutas.columna}>
      <CabeceraDelSegmento
        id={segmento.id}
        nombre={segmento.nombre}
        medidas={medidasDelSegmento(segmento)}
        buscado={segmento.buscadoAt != null}
        archivado={segmento.archivadoAt != null}
        delEntrenador={segmento.delEntrenador}
      />
      <div className={styles.rejillaFicha}>
        <div className={styles.columna}>
          <section className={`vidrio concentrica ${styles.tarjetaMapa}`} aria-label="Mapa">
            <MapaDelSegmento puntos={segmento.puntos} deporte={segmento.deporte} nombre={segmento.nombre} />
          </section>
          <div className={rutas.acciones}>
            <Link href={`/rutas/trazar?segmento=${segmento.id}`} className={buttonClassName({ variant: "outline", size: "md" })}>
              <Route className="size-5" aria-hidden />
              Trazar un recorrido
            </Link>
            {pasos.length >= 2 && (
              <Link href={`/rutas/segmentos/${segmento.id}/comparar`} className={buttonClassName({ variant: "outline", size: "md" })}>
                <GitCompareArrows className="size-5" aria-hidden />
                Comparar dos pasos
              </Link>
            )}
          </div>
          {segmento.alturas && (
            <section className={`vidrio concentrica ${styles.tarjeta}`}>
              <h2 className="rotulo">Perfil</h2>
              <PerfilDelSegmento segmento={segmento} />
            </section>
          )}
        </div>
        <div className={styles.columna}>
          {pasos.length === 0 ? (
            <p className={`vidrio ${rutas.aviso}`}>{segmento.buscadoAt ? "Ninguna de tus salidas guardadas pasa por aquí." : "Aún sin tiempos."}</p>
          ) : (
            <>
              <section className="vidrio relleno-tarjeta">
                <CifrasClave sinMarco aria-label="Mejor y último" className="-mx-2.5 -my-2">
                  <CifraClave etiqueta="Mejor" valor={mejor ? reloj(mejor.duracionS) : "—"} detalle={mejor ? fechaDeTabla(mejor.inicioAt) : undefined} cuenta={false} />
                  <CifraClave
                    etiqueta="Último"
                    valor={ultimo ? reloj(ultimo.duracionS) : "—"}
                    detalle={ultimo ? `${fechaDeTabla(ultimo.inicioAt, anoActual)}${ultimoEsElMejor || !deltaS ? "" : ` · ${masQueElMejor(deltaS)}`}` : undefined}
                    cuenta={false}
                  />
                </CifrasClave>
              </section>
              {pasos.length >= 3 && (
                <section className={`vidrio concentrica ${styles.tarjeta}`}>
                  <h2 className="rotulo">Tendencia</h2>
                  <TendenciaDeTiempos pasos={pasos} mejorId={mejorId} />
                </section>
              )}
              <section className={`vidrio concentrica ${styles.tarjetaTabla}`}>
                <h2 className="rotulo px-3.5 pt-3.5 pb-2">Tiempos · {pasos.length}</h2>
                <TablaDeTiempos pasos={pasos} deporte={segmento.deporte} mejorId={mejorId} />
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
