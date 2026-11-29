import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { FormularioPublico } from "@/components/preparacion-carrera/formulario-publico";
import { todayIso } from "@/lib/athlete/agenda";
import { horaFirmada } from "@/lib/preparacion-carrera/anti-bots";
import { TEXTOS_PUBLICOS_SON_BORRADOR, textoDeCasillaPublica } from "@/lib/consentimientos/textos";
import { leerEntradaPorClave } from "@/lib/preparacion-carrera/catalogo-queries";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import { exigirPaginaPublica } from "@/lib/preparacion-carrera/pagina-publica";
import { leerProductosParaElSelector } from "@/lib/preparacion-carrera/productos-queries";
import { createClient } from "@/lib/supabase/server";

import { pedirInformePublico } from "../acciones";

/**
 * `/preparar/<clave>` — LA PÁGINA PÚBLICA de una carrera del catálogo
 * («maraton-sevilla», «im-barcelona»): el formulario para pedir el informe sin
 * cuenta (TEXTOS.md §1). APAGADA (404) hasta el visto bueno legal
 * (`exigirPaginaPublica`). Sin indexar mientras los textos sean borrador.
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
      <TituloDeEntrada titulo={`Tu informe para ${e.nombre}`}>
        {[e.distancia_oficial, fmtFecha(e.fecha), e.ciudad].filter(Boolean).join(" · ")}. Comer y beber, ritmo, avituallamientos y los días previos, en un PDF. Gratis y sin cuenta.
      </TituloDeEntrada>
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
        />
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
