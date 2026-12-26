import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Avatar } from "@/components/chat/barra-del-chat";
import { FalloDelChat } from "@/components/chat/fallo-del-chat";
import { Pantalla } from "@/components/layout/transiciones";
import { VistaDelChat } from "@/components/grupo-chat/vista-del-chat";
import { requireAthlete } from "@/lib/auth";
import { VUELTA_A_GRUPO, vueltaDesde } from "@/lib/avisos/destinos";
import { marcarChatLeido } from "@/lib/grupo-chat/escrituras";
import {
  firmarFotos,
  leerAnunciosFijados,
  leerCitasDelGrupo,
  leerContextoDelChat,
  leerNoLeidosDelChat,
  leerPaginaDelChat,
} from "@/lib/grupo-chat/lecturas";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Chat del grupo" };

/**
 * `/grupo/chat` — EL CHAT DEL GRUPO (spec
 * `entrenos-online/docs/specs/grupo-chat/DISENO.md`), una pantalla empujada
 * desde Grupo. Se lee en el servidor lo que pinta la primera vez (contexto, la
 * última página de 50 con sus fotos firmadas, las citas, los anuncios fijados
 * y cuántos había sin leer, para la raya de nuevos) y se marca leído; lo demás
 * lo trae la vista en vivo.
 *
 * Sin grupo, al chat del entrenador (como `/grupo`). Con la migración del
 * chat aún sin aplicar, o si falla la lectura, se dice: nunca un chat vacío
 * que parezca que nadie escribe.
 */
export default async function ChatDelGrupoPage({ searchParams }: { searchParams: Promise<{ desde?: string | string[] }> }) {
  await requireAthlete();
  const { desde } = await searchParams;
  const supabase = await createClient();
  const contexto = await leerContextoDelChat(supabase, null);
  if (contexto.estado === "sin_grupo") redirect("/coach");

  // Se llega desde Grupo (el botón de su cabecera, el mensaje fijado) o desde
  // la lista «Mensajes», que lo dice en la URL: la barra vuelve a donde se vino
  // (`vueltaDesde`, el mapa único). Sin `desde`, a Grupo.
  const vuelta = vueltaDesde(desde) ?? VUELTA_A_GRUPO;
  const volver = { href: vuelta.href, etiqueta: vuelta.texto };

  if (contexto.estado !== "ok") {
    const sinActivar = contexto.estado === "no_activado";
    return (
      <Pantalla>
        <FalloDelChat
          barra={{ volver, avatar: <Avatar quien="grupo" />, nombre: "Chat del grupo" }}
          titulo={sinActivar ? "El chat del grupo aún no está activado" : "No se ha podido cargar el chat del grupo"}
          descripcion={sinActivar ? "Tu entrenador lo activará pronto." : "Comprueba la conexión y vuelve a intentarlo."}
          conReintento={!sinActivar}
        />
      </Pantalla>
    );
  }

  // Los no leídos se leen ANTES de marcar leído: son los que dice la raya.
  const [pagina, citas, anuncios, noLeidos] = await Promise.all([
    leerPaginaDelChat(supabase, null),
    leerCitasDelGrupo(supabase, null),
    leerAnunciosFijados(supabase, null),
    leerNoLeidosDelChat(supabase),
  ]);

  if (pagina.estado !== "ok") {
    return (
      <Pantalla>
        <FalloDelChat barra={{ volver, avatar: <Avatar nombre={contexto.datos.nombre} quien="grupo" />, nombre: contexto.datos.nombre }} titulo="No se ha podido cargar el chat del grupo" />
      </Pantalla>
    );
  }

  const mensajes = pagina.datos;
  const fotos = await firmarFotos(supabase, mensajes.map((m) => m.adjuntoPath ?? "").filter(Boolean));
  void marcarChatLeido(supabase, null);

  return (
    <Pantalla>
      <VistaDelChat
        contexto={contexto.datos}
        inicial={{ mensajes, fotos }}
        citas={citas.estado === "ok" ? citas.datos : []}
        anuncios={anuncios.estado === "ok" ? anuncios.datos : []}
        volver={volver}
        // El reloj del servidor: el cliente hidrata con el mismo «hoy».
        ahora={new Date().toISOString()}
        sinLeer={noLeidos.estado === "ok" ? (noLeidos.datos.get(contexto.datos.groupId) ?? 0) : 0}
      />
    </Pantalla>
  );
}
