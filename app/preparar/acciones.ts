"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";

import type { EstadoDelFormularioPublico } from "@/components/preparacion-carrera/formulario-publico";
import { todayIso } from "@/lib/athlete/agenda";
import { comprobadorDelEntorno } from "@/lib/preparacion-carrera/anti-bots";
import { leerEntradaPorClave } from "@/lib/preparacion-carrera/catalogo-queries";
import { enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";
import { bajaComercialDesdeElEnlace, borrarTodo, exigirPaginaPublica, quitarLaD7 } from "@/lib/preparacion-carrera/pagina-publica";
import { atenderPeticionPublica } from "@/lib/preparacion-carrera/pedir-publico";
import { createClient } from "@/lib/supabase/server";

/**
 * Las acciones de la PÁGINA PÚBLICA de «Preparar carrera», finas: comprueban
 * el interruptor (apagada → 404), delegan en `lib/preparacion-carrera/` y
 * redirigen. SIN CORREO (30-nov-2026): pedir lleva a su enlace personal, en
 * pantalla. NO registran el formulario, el correo ni las fichas (G-01).
 */

/** Pedir el plan: todo en `lib/preparacion-carrera/pedir-publico.ts` (barrera, BotID y base). */
export async function pedirInformePublico(_prev: EstadoDelFormularioPublico, f: FormData): Promise<EstadoDelFormularioPublico> {
  const c = await exigirPaginaPublica();
  const cliente = await createClient();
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
    },
    f,
  );
  if ("error" in salida) return { error: salida.error };
  redirect(salida.ir);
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
