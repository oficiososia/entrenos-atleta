import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { masQueElMejor, medidasDelSegmento, reloj } from "@/lib/segmentos/resumen";
import { leerComparacion } from "@/lib/segmentos/segmentos-queries";
import k from "@/components/cuenta/ajustes.module.css";
import { ContenidoDeFila, GrupoDeAjustes, GruposDeAjustes, piezasDeFila as f, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import { LienzoDeRutas } from "@/components/rutas/marco";
import { NotaDeRutas, SeccionDeRutas } from "@/components/rutas/seccion";
import { ElegirPasos, LetraDelPaso, TablaDeTramos } from "@/components/segmentos/comparar-pasos";
import { CompararPasosEsqueleto } from "@/components/segmentos/esqueletos";
import { CabeceraDeSegmentos, type VueltaDeSegmentos } from "@/components/segmentos/marco";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Comparar pasos" };

/**
 * COMPARAR DOS PASOS POR UN SEGMENTO (encargo del 20-dic-2026): A y B por su
 * id en la URL (`?a=&b=`; sin ellos, el mejor y el último), las dos cifras y,
 * tramo a tramo, dónde se ganó o se perdió (`lib/segmentos/comparar.ts`, con
 * las trazas resumidas de las dos salidas). SOLO LEE.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas con «‹ El segmento» (`CabeceraDeSegmentos`), los dos pasos y
 * sus tiempos en filas de sus grupos y la tabla en su tarjeta lisa.
 */
export default async function CompararPasosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ a?: string | string[]; b?: string | string[] }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await requireAthlete();
  const anoActual = Number(enMadrid(new Date()).fecha.slice(0, 4));
  const a = typeof sp.a === "string" ? sp.a : null;
  const b = typeof sp.b === "string" ? sp.b : null;
  return (
    <LienzoDeRutas>
      <Suspense fallback={<Esperando id={id} />}>
        <LaComparacion id={id} a={a} b={b} anoActual={anoActual} />
      </Suspense>
    </LienzoDeRutas>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TITULO = "Comparar pasos";

/** «‹ El segmento»: la ficha de la que se viene. */
const alSegmento = (id: string): VueltaDeSegmentos => ({ href: `/rutas/segmentos/${id}`, texto: "El segmento" });

/** La cabecera con su línea en hueso y la silueta de la comparación. */
function Esperando({ id }: { id: string }) {
  return (
    <>
      <CabeceraDeSegmentos vuelta={alSegmento(id)} titulo={TITULO} descripcion={null} />
      <CompararPasosEsqueleto />
    </>
  );
}

async function LaComparacion({ id, a, b, anoActual }: { id: string; a: string | null; b: string | null; anoActual: number }) {
  if (!UUID.test(id)) notFound();
  const lectura = await leerComparacion(id, a, b);
  const vuelta = alSegmento(id);
  if (lectura.estado !== "ok") {
    return (
      <>
        <CabeceraDeSegmentos vuelta={vuelta} titulo={TITULO} />
        <NotaDeRutas>No se ha podido leer el segmento. Recarga la página.</NotaDeRutas>
      </>
    );
  }
  if (!lectura.datos) {
    return (
      <>
        <CabeceraDeSegmentos vuelta={vuelta} titulo={TITULO} />
        <NotaDeRutas>Hacen falta dos pasos para comparar.</NotaDeRutas>
      </>
    );
  }
  const { segmento, pasos, a: pa, b: pb, tramos } = lectura.datos;
  const diferencia = Math.round(pb.duracionS) - Math.round(pa.duracionS);

  return (
    <>
      <CabeceraDeSegmentos vuelta={vuelta} titulo={TITULO} descripcion={`${segmento.nombre} · ${medidasDelSegmento(segmento)}`} />
      <GruposDeAjustes>
        <GrupoDeAjustes id="comparar-pasos-elegir" titulo="Pasos que se comparan">
          <ElegirPasos segmentoId={segmento.id} pasos={pasos} a={pa.id} b={pb.id} anoActual={anoActual} />
        </GrupoDeAjustes>

        <GrupoDeAjustes id="comparar-pasos-tiempos" titulo="Tiempos">
          <div className={cn(k.fila, k.conCuadrado)}>
            <LetraDelPaso lado="a" />
            <span className={f.texto}>
              <span className={f.titulo}>A</span>
            </span>
            <span className={pf.cifra}>{reloj(pa.duracionS)}</span>
          </div>
          <div className={cn(k.fila, k.conCuadrado)}>
            <LetraDelPaso lado="b" />
            <span className={f.texto}>
              <span className={f.titulo}>B</span>
            </span>
            <span className={pf.cifra}>{reloj(pb.duracionS)}</span>
          </div>
          <div className={k.fila}>
            <ContenidoDeFila titulo="B − A" derecha={<span className={pf.cifra}>{diferencia === 0 ? "=" : masQueElMejor(diferencia)}</span>} chevron={false} />
          </div>
        </GrupoDeAjustes>

        {tramos ? (
          <SeccionDeRutas id="comparar-pasos-tramos" titulo="Tramo a tramo">
            <TablaDeTramos tramos={tramos} />
          </SeccionDeRutas>
        ) : (
          <NotaDeRutas>Falta el recorrido de alguna de las dos salidas: solo se comparan los tiempos.</NotaDeRutas>
        )}
      </GruposDeAjustes>
    </>
  );
}
