import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchChannelMessages, fetchUnreadCount } from "@/lib/athlete/messages";
import { markCoachMessagesRead } from "@/app/(app)/coach/actions";
import { CoachChatView } from "@/components/coach-chat/coach-chat-view";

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
  if (!data?.display_name) {
    // La fila no llegó (RLS la bloqueó) o no tiene display_name configurado.
    return FALLBACK;
  }

  const name = data.display_name.trim();
  const parts = name.split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase() ?? "")
    .join("");

  return { displayName: name, initials: initials || "?" };
}

export default async function CoachPage() {
  const athlete = await requireAthlete();

  // Cargar en paralelo: historial de mensajes, no-leídos y nombre del coach.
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

  // Estado de error: la consulta de mensajes falló.
  if (!messagesResult.ok) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          padding: "32px 24px",
          textAlign: "center",
          gap: "12px",
        }}
      >
        <p
          style={{
            fontSize: "15px",
            fontWeight: 600,
            color: "var(--color-fg)",
            margin: 0,
          }}
        >
          No se pudo cargar la conversación
        </p>
        <p
          style={{
            fontSize: "13px",
            color: "var(--color-fg-muted)",
            margin: 0,
            maxWidth: "22rem",
            lineHeight: 1.5,
          }}
        >
          Comprueba tu conexión e inténtalo de nuevo. Si el problema persiste,
          avisa a tu entrenador.
        </p>
      </div>
    );
  }

  return (
    <CoachChatView
      initialMessages={messagesResult.messages}
      coachDisplayName={coachInfo.displayName}
      coachInitials={coachInfo.initials}
      athleteId={athlete.id}
    />
  );
}
