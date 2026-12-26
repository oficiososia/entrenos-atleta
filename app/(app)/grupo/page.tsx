import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AnillosDelMes, EsqueletoDeAnillos } from "@/components/grupo/anillos-del-mes";
import { CabeceraDelGrupo } from "@/components/grupo/cabecera-del-grupo";
import { MensajeFijado } from "@/components/grupo/mensaje-fijado";
import { Pulso, type FeedDelGrupo } from "@/components/grupo/pulso";
import { AjustesDelGrupo, InvitacionACompartir } from "@/components/grupo-social/ajustes-del-grupo";
import { HojasDelGrupo } from "@/components/grupo-social/hojas-del-grupo";
import { Rankings } from "@/components/grupo-social/rankings";
import { SelectorDeVista } from "@/components/grupo-social/selector-de-vista";
import { Vitrina } from "@/components/grupo-social/vitrina";
import { Page } from "@/components/layout/layouts";
import { Pantalla, Revelado } from "@/components/layout/transiciones";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { requireAthlete } from "@/lib/auth";
import { leerAnunciosFijados, leerNoLeidosDelChat } from "@/lib/grupo-chat/lecturas";
import { PAGINA_DEL_FEED, leerFeed, leerMeta, leerMiGrupo, leerRankings, leerVitrina } from "@/lib/grupo-social/lecturas";
import { leerHistorialDeMetas, leerMetasMes, type LecturaDeHistorial, type LecturaDeMetas } from "@/lib/grupo-social/metas-mes-lecturas";
import { hayQuePedirConsentimiento, type Lectura, type MetaLeida } from "@/lib/grupo-social/pantalla";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";
import { createClient } from "@/lib/supabase/server";

import styles from "@/components/grupo/pulso.module.css";

export const metadata: Metadata = { title: "Grupo" };

/**
 * `/grupo` — la pestaña Grupo, «Pulso» (rediseño del 23-dic-2026: dirección A
 * del mockup `Desktop/entrenos-archivo/2026-12-23-mockup-grupo/`, con los
 * anillos de la B). Lo de siempre por dentro: cada pieza se lee por su RPC
 * (`lib/grupo-social/lecturas.ts`, `metas-mes-lecturas.ts`, el chat para el
 * fijado y los no leídos) y se pinta según su `Lectura`: «no compartes» es una
 * invitación y un fallo es un fallo, nunca «no hay datos».
 *
 * De arriba abajo (`components/grupo/pulso.tsx`): título grande y segmentado,
 * «Hoy» (caras de quien ha entrenado, sacadas del feed), los anillos del mes
 * con la semana en su pie (en streaming: `grupo_metas_mes` es la RPC más
 * lenta), el fijado del entrenador, «Ahora en el grupo» y, debajo, los
 * rankings y mis insignias como antes.
 *
 * Sin grupo (o con la migración del grupo aún sin aplicar) la pestaña lleva
 * directa al chat del entrenador.
 */
export default async function GrupoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();
  const { ajustes: pideAjustes } = await searchParams;

  // A la vez (26-dic-2026): la ficha del grupo es la de la base
  // (`grupo_contexto`), no la de la sesión, así que no espera a la del atleta.
  // `leerMiGrupo` no lanza: si no hay sesión o ficha, manda la redirección de
  // `requireAthlete`. Lo demás espera a saber que tiene grupo: sin él, las RPC
  // de las metas contestan `sin_grupo`, que se registraría como un fallo.
  const [, grupo] = await Promise.all([requireAthlete(), leerMiGrupo(supabase)]);
  if (grupo.estado === "sin_grupo" || grupo.estado === "no_disponible") redirect("/coach");
  if (grupo.estado === "fallo") {
    return (
      <Pantalla>
        <Page>
          <div className={styles.pantalla}>
            <CabeceraDelGrupo conBotones={false} />
            <LecturaFallida titulo="No se pudo cargar tu grupo" />
            <Link href="/coach" className={styles.enlaceTexto}>
              Ir al chat con tu entrenador
            </Link>
          </div>
        </Page>
      </Pantalla>
    );
  }

  const a = grupo.ajustes;
  const hoy = hoyEnMadrid();
  const veFeed = a.comparte_entrenos && !a.es_menor;
  const veRankings = a.en_rankings && !a.es_menor;

  // Todo sale a la vez. Lo lento (metas del mes y su historial, la vitrina que
  // las junta) va en streaming, cada uno en su <Revelado>.
  const metasMesP = leerMetasMes(supabase);
  const historialP = leerHistorialDeMetas(supabase);
  const metaP = leerMeta(supabase);
  const vitrinaP = leerVitrina(supabase, a.athlete_id, hoy, metasMesP.then((m) => (m.estado === "ok" ? m.datos : [])));
  const sinVer = (): Promise<Lectura<never>> => Promise.resolve({ estado: a.es_menor ? "menor" : "reciprocidad" });
  const [anuncios, rankings, feed, noLeidos] = await Promise.all([
    leerAnunciosFijados(supabase, null),
    veRankings ? leerRankings(supabase) : sinVer(),
    veFeed ? leerFeed(supabase, null) : sinVer(),
    leerNoLeidosDelChat(supabase),
  ]);

  const feedDelGrupo: FeedDelGrupo =
    feed.estado === "ok"
      ? { estado: "ok", datos: feed.datos, pagina: PAGINA_DEL_FEED }
      : feed.estado === "fallo"
        ? { estado: "fallo" }
        : { estado: feed.estado === "menor" ? "menor" : "reciprocidad" };

  return (
    <AjustesDelGrupo
      inicial={{
        comparteEntrenos: a.comparte_entrenos,
        comparteInsignias: a.comparte_insignias,
        enRankings: a.en_rankings,
      }}
      esMenor={a.es_menor}
      nombreDelGrupo={a.group_nombre}
      abrirAlEntrar={pideAjustes === "1" || hayQuePedirConsentimiento(a)}
    >
      <HojasDelGrupo>
        <Pantalla>
          <Page>
            <Pulso
              hoy={hoy}
              feed={feedDelGrupo}
              cabecera={
                <CabeceraDelGrupo
                  nombre={a.group_nombre}
                  noLeidos={noLeidos.estado === "ok" ? (noLeidos.datos.get(a.group_id) ?? 0) : 0}
                  selector={<SelectorDeVista vista="grupo" />}
                />
              }
              anillos={
                <Revelado fallback={<EsqueletoDeAnillos />}>
                  <AnillosDiferidos metasMes={metasMesP} historial={historialP} meta={metaP} hoy={hoy} />
                </Revelado>
              }
              fijado={
                anuncios.estado === "ok" ? (
                  <MensajeFijado anuncios={anuncios.datos} />
                ) : anuncios.estado === "error" ? (
                  <LecturaFallida titulo="No se pudo cargar el mensaje fijado de tu entrenador" />
                ) : null
              }
              resto={
                <div className={styles.resto}>
                  {rankings.estado === "ok" ? (
                    <Rankings filas={rankings.datos} />
                  ) : rankings.estado === "fallo" ? (
                    <LecturaFallida titulo="No se pudieron cargar los rankings" />
                  ) : feedDelGrupo.estado === "ok" ? (
                    // Comparte entrenos pero no está en los rankings: solo esa invitación
                    // (si no comparte nada, la invitación común ya va en «Hoy»).
                    <section className="vidrio relleno-tarjeta" aria-labelledby="grupo-rankings">
                      <h2 id="grupo-rankings" className="rotulo">
                        Rankings de la semana
                      </h2>
                      <InvitacionACompartir
                        titulo="Los rankings son para quien aparece en ellos"
                        texto="Constancia, racha, mejora, el que más anima y horas. Para verlos, actívalo: tú también apareces."
                        esMenor={rankings.estado === "menor"}
                      />
                    </section>
                  ) : null}
                  <Revelado fallback={<div className="vidrio esqueleto h-64" aria-hidden="true" />}>
                    <VitrinaDiferida vitrina={vitrinaP} />
                  </Revelado>
                </div>
              }
            />
          </Page>
        </Pantalla>
      </HojasDelGrupo>
    </AjustesDelGrupo>
  );
}

/** Los anillos del mes, cuando llegan las metas (en streaming), con la semana en su pie. */
async function AnillosDiferidos({
  metasMes,
  historial,
  meta,
  hoy,
}: {
  metasMes: Promise<LecturaDeMetas>;
  historial: Promise<LecturaDeHistorial>;
  meta: Promise<Lectura<MetaLeida | null>>;
  hoy: string;
}) {
  const [actual, hist, semana] = await Promise.all([metasMes, historial, meta]);
  return (
    <>
      {actual.estado === "fallo" ? <LecturaFallida titulo="No se pudieron cargar las metas del mes" /> : null}
      <AnillosDelMes
        actual={actual.estado === "ok" ? actual.datos : []}
        historial={hist.estado === "ok" ? hist.datos : []}
        semana={semana.estado === "ok" ? semana.datos : null}
        hoy={hoy}
      />
    </>
  );
}

/** Mis insignias, cuando llegan (juntan las metas del mes: van detrás de ellas). */
async function VitrinaDiferida({ vitrina }: { vitrina: ReturnType<typeof leerVitrina> }) {
  const v = await vitrina;
  if (v.estado !== "ok") return <LecturaFallida titulo="No se pudieron cargar tus insignias" />;
  return <Vitrina vitrina={v.datos} seriesFallo={v.datos.seriesFallo} />;
}
