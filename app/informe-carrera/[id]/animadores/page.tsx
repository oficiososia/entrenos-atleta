import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { EnlaceParaAnimar } from "@/components/preparacion-carrera/enlace-para-animar";
import { buttonClassName } from "@/components/ui/button-clases";
import { requireAthlete } from "@/lib/auth";
import { caducariaDeLaFecha } from "@/lib/preparacion-carrera/animadores";
import { enlaceVivoParaAnimar } from "@/lib/preparacion-carrera/animadores-queries";
import { leerMiInforme } from "@/lib/preparacion-carrera/del-atleta";
import { createClient } from "@/lib/supabase/server";

import { gestionarEnlaceAccion } from "./acciones";

/**
 * `/informe-carrera/<id>/animadores` — «PARA QUIEN TE ANIMA» (F6): el atleta decide
 * si crea el enlace de su página para la familia y los amigos (`/animar/<ficha>`),
 * lo comparte y lo quita. Solo con el plan ENTREGADO (la base lo vuelve a mirar).
 * Uno ajeno o que no existe, 404 (la RLS solo deja ver los suyos).
 */
export const metadata: Metadata = { title: "Para quien te anima", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AnimadoresDelInformePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAthlete();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const cliente = await createClient();
  const r = await leerMiInforme(cliente, id);
  if (r.ok && !r.datos) notFound();
  const volver = (
    <Link href={`/informe-carrera/${id}`} className={buttonClassName({ variant: "outline", size: "sm" })}>
      Volver al plan
    </Link>
  );
  const entregado = r.ok && r.datos?.estado === "listo" && !!r.datos.cifras?.plan;
  const vivo = entregado ? await enlaceVivoParaAnimar(cliente, id) : null;
  const nombre = r.ok ? (r.datos?.entradas.carrera?.nombre ?? "tu carrera") : "tu carrera";

  return (
    <MarcoDeEntrada ancho="ancho">
      <TituloDeEntrada titulo="Para quien te anima">Una página para tu familia y tus amigos: dónde y a qué hora verte en {nombre}.</TituloDeEntrada>
      <TarjetaDeEntrada>
        {!r.ok ? (
          <p>No hemos podido cargar tu plan. Prueba en un rato.</p>
        ) : !entregado ? (
          <p>Cuando tu entrenador te entregue el plan podrás crear el enlace: las horas salen de lo que él aprueba.</p>
        ) : vivo && !vivo.ok ? (
          <p>{vivo.sinActivar ? "Esto aún no está activado. Prueba más tarde." : "No hemos podido cargarlo. Prueba en un rato."}</p>
        ) : (
          <EnlaceParaAnimar
            gestionar={gestionarEnlaceAccion.bind(null, id)}
            vivo={vivo?.ok && vivo.vivo ? { caduca: vivo.vivo.caduca } : null}
            caducaria={caducariaDeLaFecha(r.datos?.fecha_carrera ?? null)}
          />
        )}
      </TarjetaDeEntrada>
      <div>{volver}</div>
    </MarcoDeEntrada>
  );
}
