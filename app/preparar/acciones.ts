"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";

import type { EstadoDelFormularioPublico } from "@/components/preparacion-carrera/formulario-publico";
import { TEXTO_CONFIRMAR_SOLO_EL_INFORME } from "@/lib/consentimientos/textos";
import { direccionPublica } from "@/lib/direccion-publica";
import { todayIso } from "@/lib/athlete/agenda";
import { comprobadorDelEntorno } from "@/lib/preparacion-carrera/anti-bots";
import { leerEntradaPorClave } from "@/lib/preparacion-carrera/catalogo-queries";
import { correoDeEntrega, enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import { momentoDeRegenerar } from "@/lib/preparacion-carrera/modelo";
import {
  bajaComercialDesdeElEnlace,
  borrarTodo,
  exigirPaginaPublica,
  FICHA,
  generarInformeDeLaPeticion,
  nuevaFichaDelEnlace,
  quitarLaD7,
  registrarEnvio,
  verLoQueTenemos,
} from "@/lib/preparacion-carrera/pagina-publica";
import { atenderPeticionPublica, datosDelCorreo } from "@/lib/preparacion-carrera/pedir-publico";
import { confirmarInformePublico } from "@/lib/preparacion-carrera/solicitud-publica";
import { createClient } from "@/lib/supabase/server";

/**
 * Las acciones de la PÁGINA PÚBLICA de «Preparar carrera», finas: comprueban
 * el interruptor (apagada → 404), delegan en `lib/preparacion-carrera/` y
 * redirigen. NO registran el formulario, el correo ni las fichas (G-01).
 */

/** Pedir el informe: todo en `lib/preparacion-carrera/pedir-publico.ts` (barrera, BotID, base y correo). */
export async function pedirInformePublico(_prev: EstadoDelFormularioPublico, f: FormData): Promise<EstadoDelFormularioPublico> {
  const c = await exigirPaginaPublica();
  const cliente = await createClient();
  const hoy = todayIso();
  const salida = await atenderPeticionPublica(
    {
      config: c,
      cliente,
      cabeceras: await headers(),
      base: await direccionPublica(),
      ahoraMs: Date.now(),
      enviador: enviadorDelEntorno(),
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

/** El botón de la página de confirmación (un solo uso). `solo`: «Confirmar solo el informe». */
export async function confirmarPeticion(ficha: string, solo: boolean): Promise<void> {
  const c = await exigirPaginaPublica();
  if (!FICHA.test(ficha)) redirect("/preparar/confirmar/no-vale");
  const cliente = await createClient();
  const r = await confirmarInformePublico(cliente, c.secreto, ficha, solo ? TEXTO_CONFIRMAR_SOLO_EL_INFORME : null);
  if (r.resultado !== "ok") redirect(`/preparar/confirmar/${r.resultado === "caducada" ? "caducada" : "no-vale"}`);

  // B-01: el informe y la IA, solo ahora.
  await generarInformeDeLaPeticion(cliente, c.secreto, r.fichaDerechos, todayIso());
  const t = await verLoQueTenemos(cliente, c.secreto, r.fichaDerechos);
  if (t?.carrera) {
    const base = await direccionPublica();
    const d = datosDelCorreo(c, base, t.email, t.carrera.nombre, t.carrera.clave, r.fichaDerechos);
    const d7 = t.actualizarD7 && t.fechaCarrera ? momentoDeRegenerar(t.fechaCarrera) : null;
    const correo = correoDeEntrega(d, `${base}/preparar/informe/${r.fichaDerechos}`, d7 ? fmtFecha(d7.slice(0, 10)) : null, d.enlacePersonalUrl);
    const envio = await enviadorDelEntorno().enviar(correo);
    if (envio.enviado) await registrarEnvio(cliente, c.secreto, "entrega", r.peticionId);
  }
  redirect(`/preparar/mis-datos/${r.fichaDerechos}?hecho=confirmado`);
}

/* ── El enlace personal ───────────────────────────────────────────────── */

export async function quitarD7Accion(ficha: string): Promise<void> {
  const c = await exigirPaginaPublica();
  await quitarLaD7(await createClient(), c.secreto, ficha);
  redirect(`/preparar/mis-datos/${ficha}?hecho=sin_d7`);
}

export async function bajaComercialAccion(ficha: string): Promise<void> {
  const c = await exigirPaginaPublica();
  await bajaComercialDesdeElEnlace(await createClient(), c.secreto, ficha);
  redirect(`/preparar/mis-datos/${ficha}?hecho=baja`);
}

export async function borrarTodoAccion(ficha: string): Promise<void> {
  const c = await exigirPaginaPublica();
  const ok = await borrarTodo(await createClient(), c.secreto, ficha);
  redirect(ok ? "/preparar/borrado" : `/preparar/mis-datos/${ficha}?hecho=error`);
}

/**
 * «Pedir otro enlace»: rota la ficha SOLO si hay correo de verdad para mandar
 * la nueva; si no, rotarla dejaría a la persona sin enlace (el viejo deja de valer).
 */
export async function otroEnlaceAccion(ficha: string): Promise<void> {
  const c = await exigirPaginaPublica();
  const enviador = enviadorDelEntorno();
  if (!enviador.real) redirect(`/preparar/mis-datos/${ficha}?hecho=sin_correo`);
  const cliente = await createClient();
  const t = await verLoQueTenemos(cliente, c.secreto, ficha);
  if (!t?.carrera) redirect(`/preparar/mis-datos/${ficha}?hecho=error`);
  const nueva = await nuevaFichaDelEnlace(cliente, c.secreto, t.peticionId);
  if (!nueva) redirect(`/preparar/mis-datos/${ficha}?hecho=error`);
  const base = await direccionPublica();
  const d = datosDelCorreo(c, base, t.email, t.carrera.nombre, t.carrera.clave, nueva);
  const envio = await enviador.enviar(correoDeEntrega(d, `${base}/preparar/informe/${nueva}`, null, null));
  if (envio.enviado) await registrarEnvio(cliente, c.secreto, "entrega", t.peticionId);
  redirect("/preparar/enviado?otro=1");
}
