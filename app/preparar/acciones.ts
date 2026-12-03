"use server";

import { redirect, RedirectType } from "next/navigation";
import { headers } from "next/headers";
import { after } from "next/server";

import type { EstadoDelFormularioPublico } from "@/components/preparacion-carrera/formulario-publico";
import { todayIso } from "@/lib/athlete/agenda";
import { comprobadorDelEntorno } from "@/lib/preparacion-carrera/anti-bots";
import { leerEntradaPorClave } from "@/lib/preparacion-carrera/catalogo-queries";
import { enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";
import { HOTEL_EN_EL_FORMULARIO_PUBLICO } from "@/lib/preparacion-carrera/formulario";
import { atenderBusquedaDelHotel } from "@/lib/preparacion-carrera/buscar-hotel-publico";
import type { CandidatosDelHotel } from "@/lib/preparacion-carrera/hotel/geocodificar";
import { buscarCandidatosDelFormulario, limiteDeBusquedasPorIp, planosDelHotelDeLaCarrera } from "@/lib/preparacion-carrera/hotel-del-formulario";
import type { PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import { bajaComercialDesdeElEnlace, borrarTodo, exigirFormularioDelEntrenador, exigirPaginaPublica, quitarLaD7 } from "@/lib/preparacion-carrera/pagina-publica";
import { FORMA_DE_LA_CLAVE } from "@/lib/preparacion-carrera/modelo";
import { avisarAlEntrenadorAlRecibir } from "@/lib/preparacion-carrera/entrega-automatica";
import { atenderPeticionPublica } from "@/lib/preparacion-carrera/pedir-publico";
import { createClient } from "@/lib/supabase/server";

/**
 * Las acciones de la PÁGINA PÚBLICA de «Preparar carrera», finas: comprueban
 * el interruptor (apagada → 404; el del formulario, el de SU entrenador en la
 * base), delegan en `lib/preparacion-carrera/` y
 * redirigen. SIN CORREO (30-nov-2026): pedir lleva a su enlace personal, en
 * pantalla. NO registran el formulario, el correo ni las fichas (G-01).
 */

/**
 * Pedir el plan: todo en `lib/preparacion-carrera/pedir-publico.ts` (barrera,
 * BotID y base). `entrenador` es la DIRECCIÓN de la página (atada con `bind`);
 * la viera quien la viera, aquí se vuelve a mirar su interruptor y la base la
 * resuelve otra vez al pedir: nunca se acepta un uuid de fuera.
 */
export async function pedirInformePublico(entrenador: string, _prev: EstadoDelFormularioPublico, f: FormData): Promise<EstadoDelFormularioPublico> {
  const cliente = await createClient();
  const c = await exigirFormularioDelEntrenador(cliente, String(entrenador));
  const hoy = todayIso();
  const salida = await atenderPeticionPublica(
    {
      config: c,
      cliente,
      cabeceras: await headers(),
      ahoraMs: Date.now(),
      // «Avísame por correo» solo con proveedor de verdad (VALIDACION-DATOS.md §12.2).
      conCorreo: enviadorDelEntorno().real,
      comprobador: comprobadorDelEntorno(),
      leerCarrera: async (clave) => {
        const e = await leerEntradaPorClave(cliente, clave, hoy);
        return e.ok && e.datos ? e.datos : null;
      },
      // «Mi hotel»: encendido el 1-dic con lo legal cerrado (`HOTEL_EN_EL_FORMULARIO_PUBLICO`, VALIDACION-DATOS §13); solo el punto, nunca un texto.
      conHotel: HOTEL_EN_EL_FORMULARIO_PUBLICO,
    },
    f,
  );
  if ("error" in salida) return { error: salida.error };
  // (52) «Generar y entregar al recibir»: el aviso a la app del entrenador, DESPUÉS de responder (la base decide).
  const alRecibir = salida.alRecibir;
  if (alRecibir) after(() => avisarAlEntrenadorAlRecibir(alRecibir).then(() => undefined));
  // A su enlace personal SUSTITUYENDO el formulario en el historial: «Atrás» no vuelve al
  // formulario ya enviado (ni a reenviarlo), y la dirección que queda es la que se guarda.
  // Sin JavaScript, Next responde un 303 (POST → GET): recargar tampoco reenvía.
  redirect(salida.ir, RedirectType.replace);
}

/* ── «Mi hotel»: buscar y el mapita (1-dic, la búsqueda interactiva) ─────── */

/** El tope de búsquedas por huella de IP de esta instancia. */
const LIMITE_DE_BUSQUEDAS = limiteDeBusquedasPorIp();

/**
 * «Buscar» mi hotel: SOLO al pulsar el botón, con la barrera, el tope por IP y BotID
 * (`buscar-hotel-publico.ts`). Hasta cinco sitios con el punto redondeado; lo escrito
 * no se registra ni se guarda.
 */
export async function buscarHotelPublico(entrenador: string, f: FormData): Promise<CandidatosDelHotel> {
  if (!HOTEL_EN_EL_FORMULARIO_PUBLICO) return { ok: false, error: "No disponible." };
  const cliente = await createClient();
  const c = await exigirFormularioDelEntrenador(cliente, String(entrenador));
  const hoy = todayIso();
  return atenderBusquedaDelHotel(
    {
      config: c,
      cabeceras: await headers(),
      ahoraMs: Date.now(),
      comprobador: comprobadorDelEntorno(),
      permitir: LIMITE_DE_BUSQUEDAS.permitir,
      leerCarrera: async (clave) => {
        const e = await leerEntradaPorClave(cliente, clave, hoy);
        return e.ok && e.datos ? e.datos : null;
      },
      buscar: buscarCandidatosDelFormulario,
    },
    f,
  );
}

/** El mapita de la carrera para confirmar y ajustar el punto: de la base PROPIA (`mapa_base`), sin terceros. */
export async function planosDelHotelPublico(entrenador: string, clave: string): Promise<PlanoParaPintar[]> {
  if (!HOTEL_EN_EL_FORMULARIO_PUBLICO || !FORMA_DE_LA_CLAVE.test(String(clave))) return [];
  const cliente = await createClient();
  await exigirFormularioDelEntrenador(cliente, String(entrenador));
  const e = await leerEntradaPorClave(cliente, String(clave), todayIso());
  return e.ok && e.datos ? planosDelHotelDeLaCarrera(cliente, e.datos) : [];
}

/* ── El enlace personal ───────────────────────────────────────────────── */

export async function quitarD7Accion(ficha: string): Promise<void> {
  const c = await exigirPaginaPublica();
  await quitarLaD7(await createClient(), c.secreto, ficha);
  redirect(`/preparar/mis-datos/${ficha}?hecho=sin_d7#tus-datos`);
}

export async function bajaComercialAccion(ficha: string): Promise<void> {
  const c = await exigirPaginaPublica();
  await bajaComercialDesdeElEnlace(await createClient(), c.secreto, ficha);
  redirect(`/preparar/mis-datos/${ficha}?hecho=baja#tus-datos`);
}

/** «Borrar todo»: la petición, el plan y su alta SIN VERIFICAR en «Avisos de Nexo» (la base, migración 41). */
export async function borrarTodoAccion(ficha: string): Promise<void> {
  const c = await exigirPaginaPublica();
  const ok = await borrarTodo(await createClient(), c.secreto, ficha);
  redirect(ok ? "/preparar/borrado" : `/preparar/mis-datos/${ficha}?hecho=error#tus-datos`);
}
