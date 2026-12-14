"use server";

/**
 * Las acciones del CHAT DEL GRUPO en Nexo (`/grupo/chat`), FINAS: sesión del
 * atleta, validar y delegar en `lib/grupo-chat/` (espejo del entrenador).
 * Tras enviar, el aviso push a los compañeros lo programa el SERVIDOR con
 * `after()` (`lib/grupo-chat/aviso.ts`, secreto `GRUPO_PUSH_DB_SECRET`): nunca
 * retrasa ni hace fallar el mensaje, y sin claves VAPID no hace nada.
 *
 * El atleta siempre habla de SU grupo (`groupId` null): la base lo resuelve.
 */

import { getCurrentUser, requireAthlete } from "@/lib/auth";
import type { AvisosDelChat, MensajeDelChat } from "@/lib/grupo-chat/contrato";
import { programarAvisoDelMensaje } from "@/lib/grupo-chat/aviso";
import { borrarDelChat, enviarAlChat, guardarAvisosDelChat, marcarChatLeido, type Escrito } from "@/lib/grupo-chat/escrituras";
import { firmarFotos, leerPaginaDelChat, type LecturaDelChat } from "@/lib/grupo-chat/lecturas";
import { esUuid, type FotoDelChat } from "@/lib/grupo-chat/validar";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { obtenerPrevisionDelDia, type FranjaHoraria } from "@/lib/meteo/prevision-del-dia";
import { createClient } from "@/lib/supabase/server";
import { permitirServicioExterno } from "@/lib/seguridad/limite-servicios-externos";

export interface PaginaDelChat {
  mensajes: MensajeDelChat[];
  fotos: Record<string, string>;
}

/** Lo último (tras un evento en vivo o al volver) o lo anterior a `antes`. Lo último lo marca leído. */
export async function cargarPaginaDelChat(antes: string | null): Promise<LecturaDelChat<PaginaDelChat>> {
  await requireAthlete();
  if (antes !== null && Number.isNaN(Date.parse(antes))) return { estado: "error", mensaje: "Petición no válida." };
  const supabase = await createClient();
  const p = await leerPaginaDelChat(supabase, null, antes);
  if (p.estado !== "ok") return p;
  const fotos = await firmarFotos(supabase, p.datos.map((m) => m.adjuntoPath ?? "").filter(Boolean));
  if (antes === null) await marcarChatLeido(supabase, null);
  return { estado: "ok", datos: { mensajes: p.datos, fotos } };
}

export async function enviarAlChatDelGrupo(entrada: {
  groupId: string;
  cuerpo: string;
  foto: FotoDelChat | null;
  respuestaA: string | null;
}): Promise<Escrito<{ id: string }>> {
  await requireAthlete();
  if (!esUuid(entrada.groupId)) return { ok: false, error: "Petición no válida." };
  const supabase = await createClient();
  const r = await enviarAlChat(supabase, { groupId: null, cuerpo: entrada.cuerpo, foto: entrada.foto, respuestaA: entrada.respuestaA }, entrada.groupId);
  if (!r.ok) return r;
  programarAvisoDelMensaje(supabase, r.datos.id, (await getCurrentUser())?.id);
  return { ok: true, datos: { id: r.datos.id } };
}

export async function borrarMiMensaje(id: string): Promise<Escrito> {
  await requireAthlete();
  return borrarDelChat(await createClient(), id);
}

export async function guardarMisAvisosDelChat(avisos: AvisosDelChat): Promise<Escrito<AvisosDelChat>> {
  await requireAthlete();
  return guardarAvisosDelChat(await createClient(), avisos);
}

/**
 * El tiempo a la hora de una cita al aire libre: las franjas de la previsión
 * de ese día (la misma lectura que «El tiempo», `obtenerPrevisionDelDia`) que
 * caen entre la hora de inicio y el final. Solo coordenadas de la cita (de la
 * base, redondeadas), nunca la posición del atleta.
 */
export async function tiempoDeLaCita(entrada: {
  lat: number;
  lon: number;
  fecha: string;
  hora: string;
  duracionMin: number;
}): Promise<{ ok: true; franjas: FranjaHoraria[] } | { ok: false }> {
  const athlete = await requireAthlete();
  const { lat, lon, fecha, hora, duracionMin } = entrada;
  if (![lat, lon, duracionMin].every(Number.isFinite) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) return { ok: false };
  // Tope por atleta al proxy de Open-Meteo (auditoría 13-dic).
  if (!permitirServicioExterno("tiempoCita", athlete.id)) return { ok: false };
  const r = await obtenerPrevisionDelDia(lat, lon, fecha, enMadrid(new Date()).fecha);
  if (!r.ok) return { ok: false };
  const desde = Number(hora.slice(0, 2));
  const hasta = desde + Math.max(1, Math.ceil((Number(hora.slice(3, 5)) + duracionMin) / 60));
  return { ok: true, franjas: r.franjas.filter((f) => f.horaLocal >= desde && f.horaLocal < hasta) };
}
