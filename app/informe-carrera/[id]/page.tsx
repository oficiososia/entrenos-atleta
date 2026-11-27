import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BotonImprimir } from "@/components/preparacion-carrera/boton-imprimir";
import { InformeImpreso } from "@/components/preparacion-carrera/informe-impreso";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { buttonClassName } from "@/components/ui/button-clases";
import { requireAthlete } from "@/lib/auth";
import { leerMiInforme } from "@/lib/preparacion-carrera/del-atleta";
import { createClient } from "@/lib/supabase/server";

/**
 * `/informe-carrera/<id>` — EL INFORME del atleta, como página para leer y
 * para imprimir o guardar en PDF (A4). Fuera del marco de la app a propósito:
 * sin barra de pestañas, para que el papel salga limpio. La RLS solo deja ver
 * los suyos; uno ajeno o que no existe, 404.
 */

export const metadata: Metadata = { title: "Informe de carrera", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InformeDeCarreraPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAthlete();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const r = await leerMiInforme(await createClient(), id);
  if (r.ok && !r.datos) notFound();

  const volver = (
    <Link href="/preparar-carrera" className={buttonClassName({ variant: "outline", size: "sm" })}>
      Volver
    </Link>
  );

  if (!r.ok || !r.datos || r.datos.estado !== "listo" || !r.datos.cifras?.plan) {
    const estado = r.ok ? r.datos?.estado : null;
    return (
      <main className={s.fondoDelInforme}>
        <div className={s.pendiente}>
          <h1 className="text-[length:var(--fs-6)] font-extrabold">
            {!r.ok ? "No hemos podido cargar el informe" : estado === "error" ? "Tu informe no ha salido" : "Tu informe se está preparando"}
          </h1>
          <p>{estado === "error" ? "Vuelve a pedirlo desde Preparar carrera." : "Vuelve en un rato: en cuanto esté, aparecerá aquí."}</p>
          <div>{volver}</div>
        </div>
      </main>
    );
  }

  return (
    <main className={s.fondoDelInforme}>
      <InformeImpreso
        informe={r.datos}
        acciones={
          <>
            {volver}
            <BotonImprimir />
          </>
        }
      />
    </main>
  );
}
