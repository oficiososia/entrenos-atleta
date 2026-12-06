import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { MarcoDeEntrada } from "@/components/entrada/marco-de-entrada";
import { PaginaDelAnimador } from "@/components/preparacion-carrera/pagina-del-animador";
import { paginaDelAnimador } from "@/lib/preparacion-carrera/animadores";
import { animadorDeMuestra } from "@/lib/preparacion-carrera/animadores-de-muestra";
import { verPaginaDelAnimador } from "@/lib/preparacion-carrera/animadores-queries";
import { fotosDeLaCarrera } from "@/lib/preparacion-carrera/fotos-de-la-guia";
import { leerMapasDelInforme } from "@/lib/preparacion-carrera/mapa/mapa-base-queries";
import { secretoDePrepararCarrera } from "@/lib/preparacion-carrera/solicitud-publica";
import { createClient } from "@/lib/supabase/server";

/**
 * Sin validación de navegación instantánea: lee la base antes de pintar nada. Ojo: el
 * `<Suspense>` del layout raíz ya ha mandado la cabecera cuando llega el `notFound()`,
 * así que una ficha que no vale sale como la página 404 con estado 200 (igual para
 * todas: no dice si existió, y va sin indexar).
 */
export const instant = false;

/**
 * `/animar/<ficha>` — LA PÁGINA PARA QUIEN TE ANIMA (F6): pública, sin cuenta, sin
 * indexar y sin Referer (la ficha va en la URL; `next.config.ts`). La crea y la quita
 * el atleta desde su informe (`/informe-carrera/<id>/animadores`); caduca el D+2.
 * Solo lo de la versión ENTREGADA y solo dónde y cuándo verle
 * (`informe_carrera_animadores_ver`, migración 45 de entrenos-online). Los mapas, los
 * del catálogo de su carrera (`leerMapasDelInforme`, públicos). Ficha que no vale,
 * quitada o caducada: la página 404, sin decir cuál.
 */
export const metadata: Metadata = {
  title: "Dónde animar",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function AnimarPage({ params }: { params: Promise<{ ficha: string }> }) {
  await connection();
  const { ficha } = await params;
  const cliente = await createClient();
  const muestra = animadorDeMuestra(ficha);
  let p = muestra ? paginaDelAnimador(muestra) : null;
  if (!muestra) {
    const secreto = secretoDePrepararCarrera();
    if (!secreto) notFound();
    p = await verPaginaDelAnimador(cliente, secreto, ficha);
  }
  if (!p) notFound();
  const mapas = await leerMapasDelInforme(cliente, p.mapa);

  return (
    <MarcoDeEntrada ancho="ancho">
      <PaginaDelAnimador p={p} mapas={mapas} foto={fotosDeLaCarrera(p.carrera.clave).portada} />
    </MarcoDeEntrada>
  );
}
