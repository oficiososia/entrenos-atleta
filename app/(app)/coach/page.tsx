import type { Metadata } from "next";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchChannelMessages, fetchUnreadCount } from "@/lib/athlete/messages";
import { markCoachMessagesRead } from "@/app/(app)/coach/actions";
import { CoachChatView } from "@/components/coach-chat/coach-chat-view";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla } from "@/components/layout/transiciones";
import { SelectorDeVista } from "@/components/grupo-social/selector-de-vista";
import { nombreLegibleDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";
import { leerMiGrupo } from "@/lib/grupo-social/lecturas";

import styles from "@/components/coach-chat/coach-chat.module.css";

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
  searchParams: Promise<{ "me-duele"?: string }>;
}) {
  const { "me-duele": meDuele } = await searchParams;
  const athlete = await requireAthlete();

  // Cargar en paralelo: la última página del hilo (con sus adjuntos ya
  // firmados), no-leídos, nombre del coach y
  // si tiene grupo (para el selector Grupo · Entrenador de arriba).
  const [messagesResult, unreadCount, coachInfo, grupo] = await Promise.all([
    fetchChannelMessages(athlete.id),
    fetchUnreadCount(athlete.id),
    fetchCoachName(athlete.coach_id),
    createClient().then((s) => leerMiGrupo(s)),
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
        {/* El mismo cielo que la conversación, con el aviso en una tarjeta de
            vidrio encima (Amanecer). */}
        <div className={styles.view}>
          <Cielo alto="corto" />
          <div className={styles.fallo}>
            <div className={`vidrio ${styles.falloTarjeta}`}>
              <p className={styles.falloTitulo}>No se pudo cargar la conversación</p>
              <p className={styles.falloTexto}>
                Comprueba tu conexión e inténtalo de nuevo. Si el problema persiste,
                avisa a tu entrenador.
              </p>
            </div>
          </div>
        </div>
      </Pantalla>
    );
  }

  // Con grupo, el selector Grupo · Entrenador va arriba, sobre el mismo cielo
  // que la cabecera del chat (Amanecer); sin grupo no hay nada que elegir.
  return (
    <Pantalla>
      <CoachChatView
        initialMessages={messagesResult.messages}
        hayAnteriores={messagesResult.hayAnteriores}
        coachDisplayName={coachInfo.displayName}
        coachInitials={coachInfo.initials}
        athleteId={athlete.id}
        arriba={conGrupo ? <SelectorDeVista vista="entrenador" /> : undefined}
        // «Me duele algo» de Hoy: el campo arranca listo para contar dónde.
        textoInicial={meDuele ? "Me duele " : undefined}
      />
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Tu entrenador" };
