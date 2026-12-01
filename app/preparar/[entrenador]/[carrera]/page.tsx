import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PaginaDelFormulario } from "@/components/preparacion-carrera/pagina-del-formulario";
import { todayIso } from "@/lib/athlete/agenda";
import { leerEntradaPorClave } from "@/lib/preparacion-carrera/catalogo-queries";
import { HOTEL_EN_EL_FORMULARIO_PUBLICO } from "@/lib/preparacion-carrera/formulario";
import { FORMA_DE_LA_CLAVE } from "@/lib/preparacion-carrera/modelo";
import { exigirFormularioDelEntrenador } from "@/lib/preparacion-carrera/pagina-publica";
import { leerProductosParaElSelector } from "@/lib/preparacion-carrera/productos-queries";
import { createClient } from "@/lib/supabase/server";

import { buscarHotelPublico, pedirInformePublico, planosDelHotelPublico } from "../../acciones";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirFormularioDelEntrenador`). */
export const instant = false;

/**
 * `/preparar/<entrenador>/<clave>` — LA PÁGINA PÚBLICA de una carrera del
 * catálogo («maraton-valencia», «im-barcelona») para UN entrenador («borja»,
 * su dirección corta; nunca el uuid): adonde lleva el final de su guía. La
 * portada con la foto del sitio (la de la guía) y el formulario ligero en dos
 * bloques para pedir el plan SIN cuenta y SIN correo (TEXTOS.md §1), con
 * `PaginaDelFormulario` (la misma que la muestra local). El NOMBRE del
 * entrenador sale de la base con la dirección (`exigirFormularioDelEntrenador`,
 * la 50), no de una constante. Al enviarlo, su enlace personal en pantalla.
 * Dirección desconocida o su interruptor de la base apagado → 404 (el proxy, y
 * otra vez aquí); sin indexar mientras los textos sean borrador.
 * `/preparar/<clave>` (sin entrenador) ya no existe: 404.
 */

export const metadata: Metadata = { title: "Prepara tu carrera", robots: { index: false, follow: false } };

export default async function PaginaPublicaDeLaCarrera({ params }: { params: Promise<{ entrenador: string; carrera: string }> }) {
  const { entrenador, carrera } = await params;
  const cliente = await createClient();
  const c = await exigirFormularioDelEntrenador(cliente, entrenador);
  if (!FORMA_DE_LA_CLAVE.test(carrera)) notFound();
  const [entrada, productos] = await Promise.all([leerEntradaPorClave(cliente, carrera, todayIso()), leerProductosParaElSelector(cliente)]);
  if (!entrada.ok || !entrada.datos) notFound();

  return (
    <PaginaDelFormulario
      entrada={entrada.datos}
      productos={productos.ok ? productos.datos : null}
      config={c}
      accion={pedirInformePublico.bind(null, c.entrenador)}
      hotel={HOTEL_EN_EL_FORMULARIO_PUBLICO ? { buscar: buscarHotelPublico.bind(null, c.entrenador), planos: planosDelHotelPublico.bind(null, c.entrenador, entrada.datos.clave) } : null}
      entrenador={c.entrenador}
    />
  );
}
