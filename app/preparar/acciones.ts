"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";

import type { EstadoDelFormularioPublico } from "@/components/preparacion-carrera/formulario-publico";
import { TEXTO_CONFIRMAR_SOLO_EL_INFORME } from "@/lib/consentimientos/textos";
import { direccionPublica } from "@/lib/direccion-publica";
import { todayIso } from "@/lib/athlete/agenda";
import { comprobadorDelEntorno, pareceUnBot } from "@/lib/preparacion-carrera/anti-bots";
import { leerEntradaPorClave } from "@/lib/preparacion-carrera/catalogo-queries";
import { correoDeConfirmacion, correoDeEntrega, enviadorDelEntorno, type DatosDelCorreo } from "@/lib/preparacion-carrera/correo";
import { respuestasDelFormulario } from "@/lib/preparacion-carrera/formulario";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import { momentoDeRegenerar, type TramoDeEdad } from "@/lib/preparacion-carrera/modelo";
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
  type ConfiguracionPublica,
} from "@/lib/preparacion-carrera/pagina-publica";
import { confirmarInformePublico, huellaDeIp, ipDeLaPeticion, solicitarInformePublico } from "@/lib/preparacion-carrera/solicitud-publica";
import { createClient } from "@/lib/supabase/server";

/**
 * Las acciones de la PÁGINA PÚBLICA de «Preparar carrera», finas: comprueban
 * el interruptor (apagada → 404), delegan en `lib/preparacion-carrera/` y
 * redirigen. NO registran el formulario, el correo ni las fichas (G-01).
 */

const MENSAJES: Record<string, string> = {
  apagado: "Esta página no está disponible ahora mismo.",
  demasiadas: "Demasiadas peticiones. Vuelve a intentarlo más tarde.",
  email_no_valido: "Escribe un correo válido.",
  carrera_no_disponible: "Esa carrera ya no está disponible.",
  sin_consentimiento: "Marca la casilla para pedir el informe.",
  ya_pedida: "Ya pediste un informe para esta carrera: usa el enlace de tu correo.",
  datos_no_validos: "Revisa las respuestas.",
  error: "No se ha podido enviar. Vuelve a intentarlo en un rato.",
};

const TRAMOS: readonly TramoDeEdad[] = ["18_o_mas", "14_a_17", "menos_de_14"];

async function datosDelCorreo(c: ConfiguracionPublica, para: string, carrera: string, clave: string, ficha: string | null): Promise<DatosDelCorreo> {
  const base = await direccionPublica();
  return {
    para,
    carrera,
    responsable: c.responsable,
    contacto: c.contacto,
    paginaUrl: `${base}/preparar/${clave}`,
    privacidadUrl: `${base}/privacidad#preparar-carrera`,
    enlacePersonalUrl: ficha ? `${base}/preparar/mis-datos/${ficha}` : null,
  };
}

export async function pedirInformePublico(_prev: EstadoDelFormularioPublico, f: FormData): Promise<EstadoDelFormularioPublico> {
  const c = await exigirPaginaPublica();
  const h = await headers();
  const ip = ipDeLaPeticion(h) ?? "0.0.0.0";
  // Un bot: como si hubiera ido bien (no se le dice nada) y no se guarda nada.
  if (pareceUnBot(f, Date.now())) redirect("/preparar/enviado");
  const bots = await comprobadorDelEntorno().comprobar({ ficha: (f.get("cf-turnstile-response") as string | null) ?? null, ipHuella: huellaDeIp(ip, c.secreto) });
  if (!bots.ok) redirect("/preparar/enviado");

  const clave = String(f.get("clave") ?? "");
  const tramo = String(f.get("tramo_edad") ?? "") as TramoDeEdad;
  if (!TRAMOS.includes(tramo)) return { error: "Dinos tu tramo de edad." };
  if (tramo === "menos_de_14") return { error: "Con menos de 14 años no podemos preparar el informe desde aquí." };
  const { respuestas } = respuestasDelFormulario(f);
  if (!respuestas) return { error: MENSAJES.datos_no_validos! };
  const email = String(f.get("email") ?? "").trim().slice(0, 254);

  const cliente = await createClient();
  const entrada = await leerEntradaPorClave(cliente, clave, todayIso());
  if (!entrada.ok || !entrada.datos) return { error: MENSAJES.carrera_no_disponible! };

  const comerciales = tramo === "18_o_mas" ? f.get("acepta_comerciales") === "si" : null;
  const r = await solicitarInformePublico(cliente, c.secreto, ip, {
    entrenador: c.entrenador,
    responsable: c.responsable,
    email,
    catalogoId: entrada.datos.id,
    tramoEdad: tramo,
    actualizarD7: f.get("actualizar_d7") === "si",
    respuestas,
    aceptaCondiciones: f.get("acepta_condiciones") === "si",
    aceptaComerciales: comerciales,
  });
  if (r.resultado !== "ok") return { error: MENSAJES[r.resultado] ?? MENSAJES.error! };

  const base = await direccionPublica();
  const confirmar = `${base}/preparar/confirmar/${r.fichaConfirmacion}`;
  const correo = correoDeConfirmacion(await datosDelCorreo(c, email, entrada.datos.nombre, clave, null), confirmar, comerciales ? `${confirmar}?solo=informe` : null);
  const envio = await enviadorDelEntorno().enviar(correo);
  if (envio.enviado) await registrarEnvio(cliente, c.secreto, "confirmacion", r.peticionId);
  redirect("/preparar/enviado");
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
    const d = await datosDelCorreo(c, t.email, t.carrera.nombre, t.carrera.clave, r.fichaDerechos);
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
  const d = await datosDelCorreo(c, t.email, t.carrera.nombre, t.carrera.clave, nueva);
  const envio = await enviador.enviar(correoDeEntrega(d, `${base}/preparar/informe/${nueva}`, null, null));
  if (envio.enviado) await registrarEnvio(cliente, c.secreto, "entrega", t.peticionId);
  redirect("/preparar/enviado?otro=1");
}
