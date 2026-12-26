import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ListaDeConversaciones } from "@/components/chat/lista-de-conversaciones";
import { CabeceraDelGrupo } from "@/components/grupo/cabecera-del-grupo";
import { SelectorDeVista } from "@/components/grupo-social/selector-de-vista";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { requireAthlete } from "@/lib/auth";
import { leerConversaciones } from "@/lib/chat/conversaciones";
import { fechaEnMadrid } from "@/lib/chat/hilo";
import { leerContextoDelChat } from "@/lib/grupo-chat/lecturas";
import { createClient } from "@/lib/supabase/server";

import styles from "@/components/grupo/pulso.module.css";

export const metadata: Metadata = { title: "Mensajes" };

/**
 * `/grupo/mensajes` — LA LISTA DE CONVERSACIONES, el segundo segmento de Grupo
 * («Grupo · Mensajes»): la del entrenador y la del grupo, cada una con su
 * último mensaje, la hora y cuántos hay sin leer. Tocar una la empuja.
 *
 * Solo existe cuando hay más de una conversación. Sin grupo (o con su chat
 * sin activar) hay una sola, la del entrenador, y se va directo a ella, como
 * hace `/grupo`.
 */
export default async function MensajesPage() {
  const athlete = await requireAthlete();
  const supabase = await createClient();
  const contexto = await leerContextoDelChat(supabase, null);
  if (contexto.estado === "sin_grupo" || contexto.estado === "no_activado") redirect("/coach");

  const grupo = contexto.estado === "ok" ? contexto.datos : null;
  const conversaciones = await leerConversaciones(supabase, athlete.id, grupo);

  return (
    <Pantalla>
      <Page>
        <div className={styles.pantalla}>
          <CabeceraDelGrupo nombre={grupo?.nombre} conBotones={false} selector={<SelectorDeVista vista="mensajes" />} />
          <ListaDeConversaciones conversaciones={conversaciones} hoy={fechaEnMadrid(new Date())} />
          {grupo ? null : <LecturaFallida titulo="No se ha podido cargar el chat del grupo" />}
        </div>
      </Page>
    </Pantalla>
  );
}
