import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect, RedirectType } from "next/navigation";
import { connection } from "next/server";

import type { EstadoDelFormularioPublico } from "@/components/preparacion-carrera/formulario-publico";
import { PaginaDelFormulario } from "@/components/preparacion-carrera/pagina-del-formulario";
import { todayIso } from "@/lib/athlete/agenda";
import { comprobadorSinProveedor } from "@/lib/preparacion-carrera/anti-bots";
import { atenderBusquedaDelHotel } from "@/lib/preparacion-carrera/buscar-hotel-publico";
import { leerEntradaPorClave } from "@/lib/preparacion-carrera/catalogo-queries";
import { formularioDeMuestra, loQueEnviariaLaMuestra } from "@/lib/preparacion-carrera/formulario-de-muestra";
import type { CandidatosDelHotel } from "@/lib/preparacion-carrera/hotel/geocodificar";
import { buscarCandidatosDelFormulario, limiteDeBusquedasPorIp, planosDelHotelDeLaCarrera } from "@/lib/preparacion-carrera/hotel-del-formulario";
import type { PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import { FORMA_DE_LA_CLAVE } from "@/lib/preparacion-carrera/modelo";
import { ipDeLaPeticion } from "@/lib/preparacion-carrera/solicitud-publica";
import { leerProductosParaElSelector } from "@/lib/preparacion-carrera/productos-queries";
import { createClient } from "@/lib/supabase/server";

/** Bloquea a propósito, como la de verdad. */
export const instant = false;

/**
 * `/formulario-de-muestra/<clave>` — EL FORMULARIO PÚBLICO DE MUESTRA, para
 * mirarlo en local sin la base (`formulario-de-muestra.ts`): la misma página
 * que `/preparar/<entrenador>/<clave>`, con un entrenador inventado y una
 * acción que no envía nada (contesta lo que IRÍA de «mi hotel»: solo el punto).
 * «Buscar» mi hotel sí busca de verdad (Nominatim, la misma barrera sin BotID,
 * que solo existe en Vercel), para mirar la búsqueda interactiva en local.
 * Con `?auto=1`, como si el entrenador tuviera la entrega automática encendida.
 * Con `?flujo=1`, enviar hace lo que la de verdad: lleva (sustituyendo el
 * formulario en el historial) al enlace personal de muestra recién pedido; con
 * `?auto=1` además, «Estoy preparando tu plan…» y, a los 20 s, el plan en su
 * sitio (`/enlace-de-muestra/nuevo-preparando?listo-en=…`).
 * Solo con `PREPARAR_DE_MUESTRA=1` y nunca en la producción de Vercel; si no, 404.
 */

export const metadata: Metadata = { title: "Prepara tu carrera (muestra)", robots: { index: false, follow: false } };

async function noEnviar(flujo: boolean, auto: boolean, _prev: EstadoDelFormularioPublico, f: FormData): Promise<EstadoDelFormularioPublico> {
  "use server";
  if (!flujo) return { error: loQueEnviariaLaMuestra(f) };
  if (!formularioDeMuestra()) return { error: "No disponible." };
  redirect(auto ? `/enlace-de-muestra/nuevo-preparando?listo-en=${Date.now() + 20_000}` : "/enlace-de-muestra/nuevo", RedirectType.replace);
}

const LIMITE_DE_LA_MUESTRA = limiteDeBusquedasPorIp();

async function buscarDeMuestra(f: FormData): Promise<CandidatosDelHotel> {
  "use server";
  const config = formularioDeMuestra();
  if (!config) return { ok: false, error: "No disponible." };
  const cliente = await createClient();
  const hoy = todayIso();
  // En local no hay cabecera de IP: la de la máquina.
  const cabeceras = new Headers(await headers());
  if (!ipDeLaPeticion(cabeceras)) cabeceras.set("x-forwarded-for", "127.0.0.1");
  return atenderBusquedaDelHotel(
    {
      config,
      cabeceras,
      ahoraMs: Date.now(),
      comprobador: comprobadorSinProveedor,
      permitir: LIMITE_DE_LA_MUESTRA.permitir,
      leerCarrera: async (clave) => {
        const e = await leerEntradaPorClave(cliente, clave, hoy);
        return e.ok && e.datos ? e.datos : null;
      },
      buscar: buscarCandidatosDelFormulario,
    },
    f,
  );
}

async function planosDeMuestra(f: FormData): Promise<PlanoParaPintar[]> {
  "use server";
  const clave = String(f.get("clave") ?? "");
  if (!formularioDeMuestra() || !FORMA_DE_LA_CLAVE.test(clave)) return [];
  const cliente = await createClient();
  const e = await leerEntradaPorClave(cliente, clave, todayIso());
  return e.ok && e.datos ? planosDelHotelDeLaCarrera(cliente, e.datos) : [];
}

export default async function FormularioDeMuestraPage({ params, searchParams }: { params: Promise<{ carrera: string }>; searchParams: Promise<{ auto?: string | string[]; flujo?: string | string[] }> }) {
  await connection();
  const muestra = formularioDeMuestra();
  if (!muestra) notFound();
  const { carrera } = await params;
  // `?auto=1`: como un entrenador con «Generar y entregar al recibir» encendido (la primera capa que lo dice).
  const sp = await searchParams;
  const config = { ...muestra, entregaAutomatica: sp.auto === "1" };
  if (!FORMA_DE_LA_CLAVE.test(carrera)) notFound();
  const cliente = await createClient();
  const [entrada, productos] = await Promise.all([leerEntradaPorClave(cliente, carrera, todayIso()), leerProductosParaElSelector(cliente)]);
  if (!entrada.ok || !entrada.datos) notFound();
  return <PaginaDelFormulario entrada={entrada.datos} productos={productos.ok ? productos.datos : null} config={config} accion={noEnviar.bind(null, sp.flujo === "1", config.entregaAutomatica)} hotel={{ buscar: buscarDeMuestra, planos: planosDeMuestra }} entrenador={null} />;
}
