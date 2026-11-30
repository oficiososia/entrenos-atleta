import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MarcoDeEntrada, TarjetaDeEntrada } from "@/components/entrada/marco-de-entrada";
import { FormularioPublico } from "@/components/preparacion-carrera/formulario-publico";
import { PortadaPublica } from "@/components/preparacion-carrera/portada-publica";
import { todayIso } from "@/lib/athlete/agenda";
import { TEXTOS_PUBLICOS_SON_BORRADOR, textoDeCasillaPublica } from "@/lib/consentimientos/textos";
import { horaFirmada } from "@/lib/preparacion-carrera/anti-bots";
import { leerEntradaPorClave } from "@/lib/preparacion-carrera/catalogo-queries";
import { enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";
import { fotoDePortada } from "@/lib/preparacion-carrera/foto-de-portada";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import { exigirPaginaPublica } from "@/lib/preparacion-carrera/pagina-publica";
import { leerProductosParaElSelector } from "@/lib/preparacion-carrera/productos-queries";
import { createClient } from "@/lib/supabase/server";

import { pedirInformePublico } from "../acciones";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirPaginaPublica`). */
export const instant = false;

/**
 * `/preparar/<clave>` — LA PÁGINA PÚBLICA de una carrera del catálogo
 * («maraton-valencia», «im-barcelona»): adonde lleva el final de su guía. La
 * portada con la foto del sitio (la de la guía) y el formulario en tres
 * bloques para pedir el plan SIN cuenta y SIN correo (TEXTOS.md §1): al
 * enviarlo, su enlace personal en pantalla. APAGADA (404) hasta el visto bueno
 * (`exigirPaginaPublica`); sin indexar mientras los textos sean borrador. El
 * `<Suspense>` de los datos sin caché es `app/preparar/loading.tsx`.
 */

export const metadata: Metadata = { title: "Prepara tu carrera", robots: { index: false, follow: false } };

export default async function PaginaPublicaDeLaCarrera({ params }: { params: Promise<{ carrera: string }> }) {
  const c = await exigirPaginaPublica();
  const { carrera } = await params;
  if (!/^[a-z0-9-]{3,80}$/.test(carrera)) notFound();
  const cliente = await createClient();
  const [entrada, productos] = await Promise.all([leerEntradaPorClave(cliente, carrera, todayIso()), leerProductosParaElSelector(cliente)]);
  if (!entrada.ok || !entrada.datos) notFound();
  const e = entrada.datos;

  return (
    <MarcoDeEntrada ancho="ancho">
      <PortadaPublica
        carrera={e.nombre}
        distancia={e.distancia_oficial}
        meta={[fmtFecha(e.fecha), e.ciudad].filter(Boolean).join(" · ")}
        entrenador={c.responsable}
        foto={fotoDePortada(e.clave)}
      />
      <TarjetaDeEntrada>
        <FormularioPublico
          accion={pedirInformePublico}
          clave={e.clave}
          abiertoEn={horaFirmada(c.secreto, e.clave)}
          responsable={c.responsable}
          contacto={c.contacto}
          textoCasillaInforme={textoDeCasillaPublica("informe_carrera", c.responsable)}
          textoCasillaComercial={textoDeCasillaPublica("comunicaciones_entrenador", c.responsable)}
          triatlon={e.deporte === "triathlon"}
          borrador={TEXTOS_PUBLICOS_SON_BORRADOR}
          productos={productos.ok ? productos.datos : null}
          conCorreo={enviadorDelEntorno().real}
        />
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
