import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { SelectorDeVista } from "@/components/grupo-social/selector-de-vista";
import { VistaDelChat } from "@/components/grupo-chat/vista-del-chat";
import { requireAthlete } from "@/lib/auth";
import { marcarChatLeido } from "@/lib/grupo-chat/escrituras";
import {
  firmarFotos,
  leerAnunciosFijados,
  leerCitasDelGrupo,
  leerContextoDelChat,
  leerPaginaDelChat,
} from "@/lib/grupo-chat/lecturas";
import { createClient } from "@/lib/supabase/server";

import chat from "@/components/coach-chat/coach-chat.module.css";

export const metadata: Metadata = { title: "Chat del grupo" };

/**
 * `/grupo/chat` — EL CHAT DEL GRUPO (spec
 * `entrenos-online/docs/specs/grupo-chat/DISENO.md`): la primera vista del
 * selector Chat · Grupo · Entrenador. Se lee en el servidor lo que pinta la
 * primera vez (contexto, la última página con sus fotos firmadas, las citas y
 * los anuncios fijados) y se marca leído; lo demás lo trae la vista en vivo.
 *
 * Sin grupo, al chat del entrenador (como `/grupo`). Con la migración del
 * chat aún sin aplicar, se dice: nunca un chat vacío que parezca que nadie
 * escribe.
 */
export default async function ChatDelGrupoPage() {
  await requireAthlete();
  const supabase = await createClient();
  const contexto = await leerContextoDelChat(supabase, null);
  if (contexto.estado === "sin_grupo") redirect("/coach");

  if (contexto.estado !== "ok") {
    return (
      <Pantalla>
        <div className={chat.view}>
          <Cielo alto="corto" />
          <div className={chat.arriba}>
            <SelectorDeVista vista="chat" />
          </div>
          <Page>
            {contexto.estado === "no_activado" ? (
              <LecturaFallida titulo="El chat del grupo aún no está activado" descripcion="Tu entrenador lo activará pronto." />
            ) : (
              <LecturaFallida titulo="No se pudo cargar el chat del grupo" />
            )}
          </Page>
        </div>
      </Pantalla>
    );
  }

  const [pagina, citas, anuncios] = await Promise.all([
    leerPaginaDelChat(supabase, null),
    leerCitasDelGrupo(supabase, null),
    leerAnunciosFijados(supabase, null),
  ]);
  const mensajes = pagina.estado === "ok" ? pagina.datos : [];
  const fotos = await firmarFotos(supabase, mensajes.map((m) => m.adjuntoPath ?? "").filter(Boolean));
  if (pagina.estado === "ok") void marcarChatLeido(supabase, null);

  return (
    <Pantalla>
      <VistaDelChat
        contexto={contexto.datos}
        inicial={{ mensajes, fotos }}
        citas={citas.estado === "ok" ? citas.datos : []}
        anuncios={anuncios.estado === "ok" ? anuncios.datos : []}
        arriba={<SelectorDeVista vista="chat" />}
      />
    </Pantalla>
  );
}
