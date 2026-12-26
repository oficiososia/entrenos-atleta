import type { Metadata } from "next";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchChannelMessages, fetchUnreadCount } from "@/lib/athlete/messages";
import { markCoachMessagesRead } from "@/app/(app)/coach/actions";
import { Avatar } from "@/components/chat/barra-del-chat";
import { FalloDelChat } from "@/components/chat/fallo-del-chat";
import { CoachChatView } from "@/components/coach-chat/coach-chat-view";
import { Pantalla } from "@/components/layout/transiciones";
import { nombreLegibleDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";
import { VUELTA_A_HOY, vueltaDesde } from "@/lib/avisos/destinos";
import { leerSesionesCitadas } from "@/lib/chat/sesiones-citadas";

/**
 * Obtiene el nombre y las iniciales del entrenador desde `profiles`.
 *
 * IMPORTANTE — VISIBILIDAD POR RLS.
 *
 * La tabla `profiles` NO tiene una policy que deje al atleta leer la fila del
 * coach. Esto es deliberado (el coach controla su perfil, no está expuesto al
 * atleta por RLS). Intentar la query devolverá 0 filas (no un error): la
 * política de SELECT de `profiles` solo aplica al propietario de la fila.
 *
 * Consecuencia: devuelve siempre "Tu entrenador" y sin iniciales legibles.
 * Se deja la lógica de intento por si se añade una policy en el futuro
 * (cambio aditivo, cero breaking), y se retorna el fallback de forma
 * explícita para que sea fácil de arreglar sin buscar dónde está el hardcode.
 *
 * Si en algún momento el coach quiere que el atleta vea su nombre, el SQL
 * para aplicar manualmente en Supabase es:
 *
 *   CREATE POLICY profiles_coach_visible_to_athlete
 *     ON public.profiles
 *     FOR SELECT TO authenticated
 *     USING (
 *       id IN (
 *         SELECT coach_id FROM public.athletes
 *         WHERE user_id = (SELECT auth.uid())
 *       )
 *     );
 *
 * Con esa policy en su sitio, `coachDisplayName` dejaría de ser el fallback.
 */
async function fetchCoachName(coachId: string): Promise<{
  displayName: string;
  initials: string;
}> {
  const FALLBACK = { displayName: "Tu entrenador", initials: "?" };

  if (!coachId) return FALLBACK;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", coachId)
    .maybeSingle();

  if (error) {
    console.error("[fetchCoachName] RLS o error de red:", error.message);
    return FALLBACK;
  }
  // Sin fila (RLS), sin display_name o con un usuario/email en vez de nombre.
  const name = nombreLegibleDelEntrenador(data?.display_name);
  if (!name) return FALLBACK;
  const parts = name.split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase() ?? "")
    .join("");

  return { displayName: name, initials: initials || "?" };
}

export default async function CoachPage({
  searchParams,
}: {
  searchParams: Promise<{ "me-duele"?: string; desde?: string | string[] }>;
}) {
  const { "me-duele": meDuele, desde } = await searchParams;
  const athlete = await requireAthlete();

  // En paralelo: la última página del hilo (40 mensajes, con sus adjuntos ya
  // firmados), los no leídos y el nombre del entrenador. Nunca el hilo entero.
  const [messagesResult, unreadCount, coachInfo] = await Promise.all([
    fetchChannelMessages(athlete.id),
    fetchUnreadCount(athlete.id),
    fetchCoachName(athlete.coach_id),
  ]);

  // Marcar como leídos al abrir la pantalla, SOLO si hay algo sin leer.
  // No se `await` en el render: el atleta no debe esperar una escritura que
  // no afecta a lo que va a ver. Si falla (RLS, red), el badge se apaga en la
  // próxima carga o por Realtime — no es crítico.
  if (unreadCount > 0) {
    void markCoachMessagesRead();
  }

  // Se llega desde Hoy (el botón de la cabecera), desde la lista «Mensajes» de
  // Grupo o desde un aviso; los dos últimos lo dicen en la URL (`?desde=`) y
  // la barra vuelve a donde se vino (`vueltaDesde`, el mapa único). Sin
  // `desde`, o con uno que no se conoce, a Hoy.
  const vuelta = vueltaDesde(desde) ?? VUELTA_A_HOY;
  const volver = { href: vuelta.href, etiqueta: vuelta.texto };
  const sinNombre = coachInfo.initials === "?";

  if (!messagesResult.ok) {
    return (
      <Pantalla>
        <FalloDelChat
          barra={{
            volver,
            avatar: <Avatar nombre={sinNombre ? null : coachInfo.displayName} quien="entrenador" />,
            nombre: coachInfo.displayName,
          }}
        />
      </Pantalla>
    );
  }

  // Las sesiones del plan que citan los mensajes de esta página (su tarjeta).
  const sesiones = await leerSesionesCitadas(messagesResult.messages.map((m) => m.assignment_id));

  return (
    <Pantalla>
      <CoachChatView
        initialMessages={messagesResult.messages}
        hayAnteriores={messagesResult.hayAnteriores}
        coachDisplayName={coachInfo.displayName}
        coachInitials={coachInfo.initials}
        athleteId={athlete.id}
        // El reloj del servidor: el cliente hidrata con el mismo «hoy».
        ahora={new Date().toISOString()}
        volver={volver}
        sesiones={sesiones}
        // «Me duele algo» de Hoy: el campo arranca listo para contar dónde.
        textoInicial={meDuele ? "Me duele " : undefined}
      />
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Tu entrenador" };
