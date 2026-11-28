import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { BotonImprimir } from "@/components/preparacion-carrera/boton-imprimir";
import { InformeImpreso } from "@/components/preparacion-carrera/informe-impreso";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { buttonClassName } from "@/components/ui/button-clases";
import { exigirPaginaPublica, verLoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

/**
 * `/preparar/informe/<ficha>` — el informe de una petición pública, por su
 * enlace personal (A4, imprimir o guardar en PDF). La fila solo trae lo que el
 * entrenador entregó: hasta entonces, «Tu entrenador lo está preparando» con
 * el enlace a sus datos (MOTOR-UNICO §6). Una ficha que no vale, 404.
 */

export const metadata: Metadata = { title: "Tu informe de carrera", robots: { index: false, follow: false } };

export default async function InformePublicoPage({ params }: { params: Promise<{ ficha: string }> }) {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const t = await verLoQueTenemos(await createClient(), c.secreto, ficha);
  if (!t) notFound();
  const tusDatos = (
    <Link href={`/preparar/mis-datos/${ficha}`} className={buttonClassName({ variant: "outline", size: "sm" })}>
      Tus datos
    </Link>
  );
  if (!t.informe || t.informe.estado !== "listo" || !t.informe.cifras?.plan) {
    return (
      <MarcoDeEntrada>
        <TituloDeEntrada titulo="Tu entrenador lo está preparando" />
        <TarjetaDeEntrada>
          <div className="grid gap-4">
            {t.carrera ? (
              <p className="text-[length:var(--fs-5)]">
                <strong>{t.carrera.nombre}</strong>
              </p>
            ) : null}
            <div>{tusDatos}</div>
          </div>
        </TarjetaDeEntrada>
      </MarcoDeEntrada>
    );
  }
  return (
    <main className={s.fondoDelInforme}>
      <InformeImpreso
        informe={t.informe}
        acciones={
          <>
            {tusDatos}
            <BotonImprimir />
          </>
        }
      />
    </main>
  );
}
