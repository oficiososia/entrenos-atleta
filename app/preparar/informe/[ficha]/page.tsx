import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BotonImprimir } from "@/components/preparacion-carrera/boton-imprimir";
import { InformeImpreso } from "@/components/preparacion-carrera/informe-impreso";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { buttonClassName } from "@/components/ui/button-clases";
import { exigirPaginaPublica, verLoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

/** `/preparar/informe/<ficha>` — el informe de una petición pública, por su enlace personal (A4, imprimir o guardar en PDF). */

export const metadata: Metadata = { title: "Tu informe de carrera", robots: { index: false, follow: false } };

export default async function InformePublicoPage({ params }: { params: Promise<{ ficha: string }> }) {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const t = await verLoQueTenemos(await createClient(), c.secreto, ficha);
  if (!t?.informe || t.informe.estado !== "listo" || !t.informe.cifras?.plan) notFound();
  return (
    <main className={s.fondoDelInforme}>
      <InformeImpreso
        informe={t.informe}
        acciones={
          <>
            <Link href={`/preparar/mis-datos/${ficha}`} className={buttonClassName({ variant: "outline", size: "sm" })}>
              Tus datos
            </Link>
            <BotonImprimir />
          </>
        }
      />
    </main>
  );
}
