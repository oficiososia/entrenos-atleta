"use server";

import { LIMITE_BUSQUEDA_MUNICIPIO } from "@/lib/athlete/limites";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { buscarLocalidades, municipioDe, NOMBRE_SIN_MUNICIPIO, type Localidad } from "@/lib/meteo/localidad";
import { redondearCoordenada } from "@/lib/meteo/open-meteo";
import { escribirPunto } from "@/lib/meteo/posicion-del-dispositivo";
import { COOKIE_SITIO_BUSCADO, VIDA_BUSCADO_S } from "@/lib/meteo/posicion-del-tiempo";
import { MAX_SITIOS } from "@/lib/meteo/sitios";
import { leerLaVistaDelTiempo, type VistaCompletaDelTiempo } from "@/lib/meteo/vista-del-tiempo";
import { createClient } from "@/lib/supabase/server";

/**
 * LOS SITIOS DEL TIEMPO: buscarlos, guardarlos (hasta `MAX_SITIOS`), elegir el
 * principal, quitarlos y ordenarlos; y abrir uno en «El tiempo» (guardado o
 * buscado sin guardar) sin salir de la pantalla (`abrirSitio`). Las usan
 * la vista «El tiempo» (`app/(app)/tiempo/`), Ajustes (`/ajustes/tiempo`) y la
 * invitación (`invitacion-al-tiempo.tsx`). Vivían en
 * `app/(app)/ajustes/tiempo/actions.ts` cuando solo había una localidad.
 *
 * Las escrituras van por las funciones de la base (`weather_place_add`,
 * `_set_principal`, `_remove`, `_reorder`; migración `entrenos-online`
 * 20261101140000), que hacen cumplir el tope de 5 y el principal único y solo
 * tocan los sitios de quien llama (RLS). Hasta que esa migración esté
 * aplicada, no existen (PostgREST: PGRST202) y se dice que aún no se puede
 * guardar, sin fingir un guardado.
 *
 * Las coordenadas llegan en el CUERPO, se redondean a 2 decimales aquí (y otra
 * vez en la base) y nunca viajan en la URL.
 */

export type ResultadoGuardar = { ok: true; id: string; nombre: string } | { ok: false; motivo: string };
export type ResultadoCambio = { ok: true } | { ok: false; motivo: string };

const Texto = z.object({ texto: z.string().trim().min(2).max(LIMITE_BUSQUEDA_MUNICIPIO) });
const Punto = z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) });
const Guardar = Punto.extend({ nombre: z.string().trim().min(1).max(120) });
const Id = z.object({ id: z.string().uuid() });
const Ids = z.object({ ids: z.array(z.string().uuid()).min(1).max(MAX_SITIOS) });

export async function buscarLocalidad(
  entrada: unknown,
): Promise<{ estado: "ok"; localidades: Localidad[] } | { estado: "error"; motivo: string }> {
  await requireAthlete();
  const p = Texto.safeParse(entrada);
  if (!p.success) return { estado: "error", motivo: "Escribe al menos dos letras." };
  const r = await buscarLocalidades(p.data.texto);
  if (!r.ok) {
    console.error("[meteo.sitios] buscar", r.error);
    return { estado: "error", motivo: "No se ha podido buscar. Inténtalo en un momento." };
  }
  return { estado: "ok", localidades: r.localidades };
}

/** El error de la base, dicho al atleta. */
function motivoDe(error: { code?: string; message?: string }): string {
  if (error.code === "PGRST202") return "Todavía no se pueden guardar sitios.";
  if (error.code === "42501") return "Tu cuenta no está vinculada a ninguna ficha de atleta. Habla con tu entrenador.";
  if (error.code === "23505") return "Ese sitio ya lo tienes guardado.";
  if (error.message?.includes("Como mucho")) return `Como mucho ${MAX_SITIOS} sitios. Quita uno para guardar otro.`;
  return "No se ha podido guardar. Inténtalo en un momento.";
}

/** Todo lo que lee los sitios: «Hoy», el día, el calendario, `/tiempo` y Ajustes (todo lo de (app)). */
function revalidar() {
  revalidatePath("/", "layout");
}

async function anadir(nombre: string, lat: number, lon: number): Promise<ResultadoGuardar> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("weather_place_add", {
    p_nombre: nombre,
    p_lat: redondearCoordenada(lat),
    p_lon: redondearCoordenada(lon),
  });
  if (error) {
    console.error("[meteo.sitios] guardar", error);
    return { ok: false, motivo: motivoDe(error) };
  }
  // La función devuelve la fila: sin ella, no se cuenta como guardado.
  if (!data?.id) return { ok: false, motivo: "No se ha podido confirmar el guardado." };
  revalidar();
  return { ok: true, id: data.id, nombre };
}

export async function guardarSitio(entrada: unknown): Promise<ResultadoGuardar> {
  await requireAthlete();
  const p = Guardar.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Sitio no válido." };
  return anadir(p.data.nombre, p.data.lat, p.data.lon);
}

/** Desde el GPS: el pueblo de OpenStreetMap como nombre, o uno genérico si no contesta. */
export async function guardarDesdeMiUbicacion(entrada: unknown): Promise<ResultadoGuardar> {
  await requireAthlete();
  const p = Punto.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Ubicación no válida." };
  const lat = redondearCoordenada(p.data.lat);
  const lon = redondearCoordenada(p.data.lon);
  return anadir((await municipioDe(lat, lon)) ?? NOMBRE_SIN_MUNICIPIO, lat, lon);
}

async function cambio(
  fn: () => PromiseLike<{ error: { code?: string; message?: string } | null }>,
): Promise<ResultadoCambio> {
  const { error } = await fn();
  if (error) {
    console.error("[meteo.sitios] cambiar", error);
    return { ok: false, motivo: motivoDe(error) };
  }
  revalidar();
  return { ok: true };
}

export async function hacerPrincipal(entrada: unknown): Promise<ResultadoCambio> {
  await requireAthlete();
  const p = Id.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Sitio no válido." };
  const supabase = await createClient();
  return cambio(() => supabase.rpc("weather_place_set_principal", { p_id: p.data.id }));
}

export async function quitarSitio(entrada: unknown): Promise<ResultadoCambio> {
  await requireAthlete();
  const p = Id.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Sitio no válido." };
  const supabase = await createClient();
  return cambio(() => supabase.rpc("weather_place_remove", { p_id: p.data.id }));
}

export async function reordenarSitios(entrada: unknown): Promise<ResultadoCambio> {
  await requireAthlete();
  const p = Ids.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Orden no válido." };
  const supabase = await createClient();
  return cambio(() => supabase.rpc("weather_place_reorder", { p_ids: p.data.ids }));
}

const Abrir = z.union([
  z.object({ sitio: z.string().uuid().nullable() }),
  z.object({ buscado: Guardar }),
]);

/**
 * Cambiar de sitio en «El tiempo» sin salir de la pantalla: devuelve la vista
 * entera de ese sitio (`leerLaVistaDelTiempo`, los siete días) y el cliente
 * cambia la URL a `?sitio=<id>` sin navegar. `{ sitio: null }` = el de siempre.
 *
 * Un sitio BUSCADO y no guardado viaja en el CUERPO (nombre y coordenadas, a 2
 * decimales) y se deja además en una cookie `httpOnly` de unas horas que lee
 * `posicionParaLaVista` con `?sitio=buscado`, para que recargar lo respete. La
 * URL no lleva coordenadas.
 */
export async function abrirSitio(entrada: unknown): Promise<VistaCompletaDelTiempo | null> {
  await requireAthlete();
  const p = Abrir.safeParse(entrada);
  if (!p.success) return null;
  if ("buscado" in p.data) {
    const b = { nombre: p.data.buscado.nombre, lat: redondearCoordenada(p.data.buscado.lat), lon: redondearCoordenada(p.data.buscado.lon) };
    (await cookies()).set(COOKIE_SITIO_BUSCADO, JSON.stringify({ n: b.nombre, p: escribirPunto(b) }), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: VIDA_BUSCADO_S,
    });
    return leerLaVistaDelTiempo("buscado", b);
  }
  return leerLaVistaDelTiempo(p.data.sitio);
}
