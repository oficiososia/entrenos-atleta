import "server-only";

import { fetchUnreadCount } from "@/lib/athlete/messages";
import { nombreLegibleDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";
import { enUnaLinea } from "@/lib/chat/texto";
import type { ContextoDelChat, MensajeDelChat } from "@/lib/grupo-chat/contrato";
import { autorDelMensaje } from "@/lib/grupo-chat/entrenador-a-la-vista";
import { leerNoLeidosDelChat, leerPaginaDelChat, type ClienteDelChat } from "@/lib/grupo-chat/lecturas";
import type { createClient } from "@/lib/supabase/server";

/**
 * LA LISTA DE CONVERSACIONES del atleta: la de su entrenador y la de su grupo.
 * Para cada una, lo justo de su fila: el ÚLTIMO mensaje (una sola fila, nunca
 * el hilo) y cuántos hay sin leer.
 *
 * Los sin leer salen de las MISMAS fuentes que el resto de la app, para que
 * todas las insignias digan lo mismo: `fetchUnreadCount` (el botón de Hoy y la
 * barra lateral) y `grupo_chat_no_leidos` (la cabecera de Grupo).
 *
 * Nada de lo que aquí se lee se registra: un fallo deja la fila sin resumen,
 * no escribe el mensaje en ningún log.
 */

export interface Conversacion {
  id: "entrenador" | "grupo";
  href: string;
  nombre: string;
  /** Para el avatar: el nombre legible del entrenador (o null), o el del grupo. */
  nombreParaAvatar: string | null;
  /** El último mensaje en una línea, o null si no hay ninguno (o no se pudo leer). */
  ultimo: string | null;
  /** ISO del último mensaje. */
  cuando: string | null;
  sinLeer: number;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

interface UltimoDelEntrenador {
  body: string | null;
  sender_role: "coach" | "athlete";
  created_at: string;
  attachment_kind: "image" | "audio" | null;
}

async function ultimoDelEntrenador(supabase: Supabase, athleteId: string): Promise<UltimoDelEntrenador | null> {
  const { data, error } = await supabase
    .from("coach_athlete_messages")
    .select("body, sender_role, created_at, attachment_kind")
    .eq("athlete_id", athleteId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1);
  if (error || !data?.[0]) return null;
  return data[0] as unknown as UltimoDelEntrenador;
}

function resumenDelEntrenador(m: UltimoDelEntrenador): string {
  const cuerpo = m.body?.trim() || (m.attachment_kind === "audio" ? "Audio" : m.attachment_kind === "image" ? "Foto" : "Mensaje");
  return enUnaLinea(`${m.sender_role === "athlete" ? "Tú: " : ""}${cuerpo}`);
}

function resumenDelGrupo(m: MensajeDelChat): string {
  if (m.tipo === "sistema") return enUnaLinea(m.cuerpo);
  if (m.borradoEn !== null) return "Mensaje borrado";
  return enUnaLinea(`${autorDelMensaje(m)}: ${m.cuerpo.trim() || "Foto"}`);
}

export async function leerConversaciones(supabase: Supabase, athleteId: string, grupo: ContextoDelChat | null): Promise<Conversacion[]> {
  const cliente = supabase as unknown as ClienteDelChat;
  const [ultimoCoach, sinLeerCoach, ultimaPagina, noLeidos] = await Promise.all([
    ultimoDelEntrenador(supabase, athleteId),
    fetchUnreadCount(athleteId),
    grupo ? leerPaginaDelChat(cliente, null, null, 1) : null,
    grupo ? leerNoLeidosDelChat(cliente) : null,
  ]);

  const entrenador = grupo ? nombreLegibleDelEntrenador(grupo.entrenadorNombre) : null;
  const lista: Conversacion[] = [
    {
      id: "entrenador",
      href: "/coach?desde=mensajes",
      nombre: entrenador ?? "Tu entrenador",
      nombreParaAvatar: entrenador,
      ultimo: ultimoCoach ? resumenDelEntrenador(ultimoCoach) : null,
      cuando: ultimoCoach?.created_at ?? null,
      sinLeer: sinLeerCoach,
    },
  ];

  if (grupo) {
    const ultimo = ultimaPagina?.estado === "ok" ? (ultimaPagina.datos.at(-1) ?? null) : null;
    lista.push({
      id: "grupo",
      href: "/grupo/chat?desde=mensajes",
      nombre: grupo.nombre,
      nombreParaAvatar: grupo.nombre,
      ultimo: ultimo ? resumenDelGrupo(ultimo) : null,
      cuando: ultimo?.creadoEn ?? null,
      sinLeer: noLeidos?.estado === "ok" ? (noLeidos.datos.get(grupo.groupId) ?? 0) : 0,
    });
  }

  // La más reciente, arriba; sin mensajes, al final.
  return lista.sort((a, b) => (b.cuando ?? "").localeCompare(a.cuando ?? ""));
}
