import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchChannelMessages, fetchUnreadCount } from "@/lib/athlete/messages";
import { markCoachMessagesRead } from "@/app/(app)/coach/actions";
import { CoachChatView } from "@/components/coach-chat/coach-chat-view";
import { Pantalla } from "@/components/layout/transiciones";
import { SelectorDeVista } from "@/components/grupo-social/selector-de-vista";
import { leerMiGrupo } from "@/lib/grupo-social/lecturas";

import styles from "@/components/coach-chat/coach-chat.module.css";
import estilosGrupo from "@/components/grupo-social/grupo.module.css";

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

  // Cargar en paralelo: historial de mensajes, no-leídos, nombre del coach y
  // si tiene grupo (para el selector Grupo · Entrenador de arriba).
  const [messagesResult, unreadCount, coachInfo, grupo] = await Promise.all([
    fetchChannelMessages(athlete.id),
    fetchUnreadCount(athlete.id),
    fetchCoachName(athlete.coach_id),
    createClient().then((s) => leerMiGrupo(s, athlete.id)),
  ]);
  // Sin grupo (o si no se pudo saber) no hay nada que elegir: el chat a pantalla
  // entera, como siempre. Un fallo aquí no tumba el chat.
  const conGrupo = grupo.estado === "con_grupo";

  // Marcar como leídos al abrir la pantalla, SOLO si hay algo sin leer.
  // No se `await` en el render: el atleta no debe esperar una escritura que
  // no afecta a lo que va a ver. Si falla (RLS, red), el badge se apaga en la
  // próxima carga o por Realtime — no es crítico.
  if (unreadCount > 0) {
    void markCoachMessagesRead();
  }

  // Estado de error: la consulta de mensajes falló.
  //
  // Estaba escrito con `style={{}}` en línea, con un `15px` y un `13px` fuera
  // de la rampa `--fs-*` que respeta el resto de la app. Un atributo `style` no
  // admite `@media`, así que mientras esas reglas vivieran ahí este trozo de
  // `/coach` no podía tener escritorio — el mismo bloqueo que tenían las tres
  // vistas del canal y que se resolvió del mismo modo. Las clases y el porqué
  // de cada tamaño están en `coach-chat.module.css`.
  if (!messagesResult.ok) {
    return (
      <Pantalla>
        <div className={styles.fallo}>
          <p className={styles.falloTitulo}>No se pudo cargar la conversación</p>
          <p className={styles.falloTexto}>
            Comprueba tu conexión e inténtalo de nuevo. Si el problema persiste,
            avisa a tu entrenador.
          </p>
        </div>
      </Pantalla>
    );
  }

  const chat = (
    <CoachChatView
      initialMessages={messagesResult.messages}
      coachDisplayName={coachInfo.displayName}
      coachInitials={coachInfo.initials}
      athleteId={athlete.id}
    />
  );

  if (!conGrupo) return <Pantalla>{chat}</Pantalla>;

  // Con grupo: arriba el selector (fuera de <Pantalla>, para que al cambiar de
  // vista solo se deslice su pastilla) y el chat se lleva EXACTAMENTE el resto
  // de la altura (`.conChat`): el campo de escribir no puede quedar bajo el pliegue.
  return (
    <div className={estilosGrupo.conChat}>
      <SelectorDeVista vista="entrenador" />
      <div className={estilosGrupo.chatResto}>
        <Pantalla>{chat}</Pantalla>
      </div>
    </div>
  );
}
