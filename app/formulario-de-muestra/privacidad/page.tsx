import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { PaginaDeInformacionCompleta } from "@/components/preparacion-carrera/informacion-de-tus-datos";
import { TEXTOS_PUBLICOS_SON_BORRADOR } from "@/lib/consentimientos/textos";
import { enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";
import { formularioDeMuestra } from "@/lib/preparacion-carrera/formulario-de-muestra";

/** Bloquea a propósito, como la de verdad. */
export const instant = false;

/**
 * `/formulario-de-muestra/privacidad` — la información completa del formulario DE
 * MUESTRA (`/formulario-de-muestra/<clave>` la enlaza), con su entrenador inventado y
 * «mi hotel», como la muestra; `?auto=1`, con la entrega automática encendida. Solo con
 * `PREPARAR_DE_MUESTRA=1` y nunca en la producción de Vercel; si no, 404.
 */

export const metadata: Metadata = { title: "Tus datos al preparar tu carrera (muestra)", robots: { index: false, follow: false } };

export default async function InformacionCompletaDeMuestraPage({ searchParams }: { searchParams: Promise<{ auto?: string | string[] }> }) {
  await connection();
  const config = formularioDeMuestra();
  if (!config) notFound();
  const { auto } = await searchParams;
  return (
    <PaginaDeInformacionCompleta
      circunstancias={{ responsable: config.responsable, contacto: config.contacto, conHotel: true, conCorreo: enviadorDelEntorno().real, entregaAutomatica: auto === "1" }}
      borrador={TEXTOS_PUBLICOS_SON_BORRADOR}
    />
  );
}
