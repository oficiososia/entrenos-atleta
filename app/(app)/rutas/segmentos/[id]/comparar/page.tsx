import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAthlete } from "@/lib/auth";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { masQueElMejor, medidasDelSegmento, reloj } from "@/lib/segmentos/resumen";
import { leerComparacion } from "@/lib/segmentos/segmentos-queries";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { CifraClave, CifrasClave } from "@/components/ui/cifra-clave";
import { Icon } from "@/components/ui/icon";
import { ElegirPasos, TablaDeTramos } from "@/components/segmentos/comparar-pasos";
import rutas from "@/components/rutas/mis-rutas.module.css";
import styles from "@/components/segmentos/segmentos.module.css";

export const metadata: Metadata = { title: "Comparar pasos" };

/**
 * COMPARAR DOS PASOS POR UN SEGMENTO (encargo del 20-dic-2026): A y B por su
 * id en la URL (`?a=&b=`; sin ellos, el mejor y el último), las dos cifras y,
 * tramo a tramo, dónde se ganó o se perdió (`lib/segmentos/comparar.ts`, con
 * las trazas resumidas de las dos salidas). SOLO LEE.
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
    <Pantalla>
      <Cielo>
        <Page>
          <Suspense fallback={<div className="esqueleto h-64 rounded-[var(--radio-tarjeta)]" aria-hidden />}>
            <LaComparacion id={id} a={a} b={b} anoActual={anoActual} />
          </Suspense>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function LaComparacion({ id, a, b, anoActual }: { id: string; a: string | null; b: string | null; anoActual: number }) {
  if (!UUID.test(id)) notFound();
  const lectura = await leerComparacion(id, a, b);
  const volver = (
    <Link href={`/rutas/segmentos/${id}`} transitionTypes={VOLVER} className={`pulsable ${rutas.volver}`}>
      <Icon name="atras" className="size-5" aria-hidden />
      El segmento
    </Link>
  );
  if (lectura.estado !== "ok") return <div className={rutas.columna}>{volver}<p className={`vidrio ${rutas.aviso}`}>No se ha podido leer el segmento.</p></div>;
  if (!lectura.datos) return <div className={rutas.columna}>{volver}<p className={`vidrio ${rutas.aviso}`}>Hacen falta dos pasos para comparar.</p></div>;
  const { segmento, pasos, a: pa, b: pb, tramos } = lectura.datos;
  const diferencia = Math.round(pb.duracionS) - Math.round(pa.duracionS);

  return (
    <div className={rutas.columna}>
      <header className={rutas.cabecera}>
        <div>
          {volver}
          <h1 className={rutas.titularRuta}>{segmento.nombre}</h1>
          <p className={rutas.meta}>{medidasDelSegmento(segmento)}</p>
        </div>
      </header>
      <section className={`vidrio concentrica ${styles.tarjeta}`} aria-label="Pasos que se comparan">
        <ElegirPasos segmentoId={segmento.id} pasos={pasos} a={pa.id} b={pb.id} anoActual={anoActual} />
      </section>
      <section className="vidrio relleno-tarjeta">
        <CifrasClave sinMarco aria-label="A, B y la diferencia" className="-mx-2.5 -my-2">
          <CifraClave etiqueta="A" valor={reloj(pa.duracionS)} cuenta={false} />
          <CifraClave etiqueta="B" valor={reloj(pb.duracionS)} cuenta={false} />
          <CifraClave etiqueta="B − A" valor={diferencia === 0 ? "=" : masQueElMejor(diferencia)} cuenta={false} />
        </CifrasClave>
      </section>
      {tramos ? (
        <section className={`vidrio concentrica ${styles.tarjetaTabla}`}>
          <h2 className="rotulo px-3.5 pt-3.5 pb-2">Tramo a tramo</h2>
          <TablaDeTramos tramos={tramos} />
        </section>
      ) : (
        <p className={`vidrio ${rutas.aviso}`}>Falta el recorrido de alguna de las dos salidas: solo se comparan los tiempos.</p>
      )}
    </div>
  );
}
