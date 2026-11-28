import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BotonImprimir } from "@/components/preparacion-carrera/boton-imprimir";
import { ChatDeLaCarrera } from "@/components/preparacion-carrera/chat-de-la-carrera";
import { InformeImpreso } from "@/components/preparacion-carrera/informe-impreso";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { buttonClassName } from "@/components/ui/button-clases";
import { requireAthlete } from "@/lib/auth";
import { preguntasSugeridas } from "@/lib/preparacion-carrera/chat-contexto";
import { cargarDatosDelChat, leerConversacion } from "@/lib/preparacion-carrera/chat-queries";
import { leerMiInforme } from "@/lib/preparacion-carrera/del-atleta";
import { createClient } from "@/lib/supabase/server";

/**
 * `/informe-carrera/<id>` — EL INFORME del atleta, como página para leer y
 * para imprimir o guardar en PDF (A4). Fuera del marco de la app a propósito:
 * sin barra de pestañas, para que el papel salga limpio. La RLS solo deja ver
 * los suyos; uno ajeno o que no existe, 404. «Preguntar» (el chat de la
 * carrera) solo sale si su tabla existe (`leerConversacion` ≠ null) y el
 * informe tiene ficha del catálogo.
 */

export const metadata: Metadata = { title: "Informe de carrera", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InformeDeCarreraPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAthlete();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const cliente = await createClient();
  const r = await leerMiInforme(cliente, id);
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

  const [chat, conversacion] = await Promise.all([cargarDatosDelChat(cliente, id), leerConversacion(cliente, id)]);
  const preguntar =
    chat.ok && conversacion ? <ChatDeLaCarrera informeId={id} sugeridas={preguntasSugeridas(chat.datos)} conversacion={conversacion} /> : null;

  return (
    <main className={s.fondoDelInforme}>
      <InformeImpreso
        informe={r.datos}
        conDondeEntrenar
        acciones={
          <>
            {volver}
            {preguntar}
            <BotonImprimir />
          </>
        }
      />
    </main>
  );
}
