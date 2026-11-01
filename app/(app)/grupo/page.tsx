import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import {
  AjustesDelGrupo,
  BotonAjustesDelGrupo,
  InvitacionACompartir,
} from "@/components/grupo-social/ajustes-del-grupo";
import { Feed } from "@/components/grupo-social/feed";
import { MetaComun } from "@/components/grupo-social/meta-comun";
import { Rankings } from "@/components/grupo-social/rankings";
import { SelectorDeVista } from "@/components/grupo-social/selector-de-vista";
import { Tablon } from "@/components/grupo-social/tablon";
import { Vitrina } from "@/components/grupo-social/vitrina";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  PAGINA_DEL_FEED,
  leerFeed,
  leerMeta,
  leerMiGrupo,
  leerRankings,
  leerTablon,
  leerVitrina,
} from "@/lib/grupo-social/lecturas";
import { comparteAlgo, hayQuePedirConsentimiento, type Lectura } from "@/lib/grupo-social/pantalla";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";

import styles from "@/components/grupo-social/grupo.module.css";

export const metadata: Metadata = { title: "Grupo" };

/**
 * `/grupo` — la sección social del grupo (spec
 * `entrenos-online/docs/specs/grupo-social/PLAN.md`). La pestaña «Grupo» de la
 * barra abre aquí; arriba, el selector Grupo · Entrenador (`/coach`, el chat).
 *
 * De arriba abajo: consentimiento (hoja), tablón del entrenador, meta común,
 * rankings de la semana, feed y mis insignias. Cada pieza se lee por su RPC
 * (`lib/grupo-social/lecturas.ts`) y se pinta según su `Lectura`: «no
 * compartes» es una invitación, un fallo es un fallo — nunca «no hay datos».
 *
 * Sin grupo (o con la migración del grupo aún sin aplicar en la base) no hay
 * nada que enseñar: la pestaña lleva directa al chat.
 */
export default async function GrupoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAthlete();
  const supabase = await createClient();
  const { ajustes: pideAjustes } = await searchParams;

  // La ficha del grupo es la de la base (`grupo_contexto`), no la de la sesión:
  // todo lo de abajo (vitrina incluida) usa `a.athlete_id` para no mezclar grupos.
  const grupo = await leerMiGrupo(supabase);
  if (grupo.estado === "sin_grupo" || grupo.estado === "no_disponible") redirect("/coach");
  if (grupo.estado === "fallo") {
    return (
      <Pantalla>
        <Page>
          <div className={styles.columna}>
            <LecturaFallida titulo="No se pudo cargar tu grupo" />
            <Link href="/coach" className={styles.enlace}>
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

  // En paralelo. Lo que la base no le dejaría ver (reciprocidad, menor) ni se pide.
  const [tablon, meta, rankings, feed, vitrina] = await Promise.all([
    leerTablon(supabase),
    leerMeta(supabase),
    veRankings ? leerRankings(supabase) : Promise.resolve<Lectura<never>>({ estado: a.es_menor ? "menor" : "reciprocidad" }),
    veFeed ? leerFeed(supabase, null) : Promise.resolve<Lectura<never>>({ estado: a.es_menor ? "menor" : "reciprocidad" }),
    leerVitrina(supabase, a.athlete_id, hoy),
  ]);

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
      {/* UN solo hijo para la rejilla del shell (`.scroll`): con dos, el selector
          caería en la fila que se estira. El selector va FUERA de <Pantalla>: al
          pasar a /coach no se funde, solo se desliza su pastilla. */}
      <div>
        <SelectorDeVista vista="grupo" />
        <Pantalla>
          <Page>
            <div className={styles.columna}>
              <header className={styles.cabecera}>
                <div>
                  <h1 className={styles.titulo}>{a.group_nombre ?? "Tu grupo"}</h1>
                  <p className={styles.subtitulo}>
                    {a.es_menor
                      ? "Lees el tablón y la meta del grupo."
                      : comparteAlgo(a)
                        ? "Compartes con tu grupo. Lo cambias cuando quieras."
                        : "No compartes nada con tu grupo."}
                  </p>
                </div>
                <BotonAjustesDelGrupo />
              </header>

              {tablon.estado === "ok" ? (
                <Tablon entradas={tablon.datos} />
              ) : (
                <LecturaFallida titulo="No se pudo cargar el tablón de tu entrenador" />
              )}

              {meta.estado === "ok" ? (
                meta.datos ? <MetaComun meta={meta.datos} /> : null
              ) : (
                <LecturaFallida titulo="No se pudo cargar la meta del grupo" />
              )}

              {rankings.estado === "ok" ? (
                <Rankings filas={rankings.datos} />
              ) : rankings.estado === "fallo" ? (
                <LecturaFallida titulo="No se pudieron cargar los rankings" />
              ) : (
                <section className={styles.seccion} aria-labelledby="grupo-rankings">
                  <h2 id="grupo-rankings" className={styles.rotulo}>
                    Rankings de la semana
                  </h2>
                  <InvitacionACompartir
                    titulo="Los rankings son para quien aparece en ellos"
                    texto="Constancia, racha, mejora, el que más anima y horas. Para verlos, actívalo: tú también apareces."
                    esMenor={rankings.estado === "menor"}
                  />
                </section>
              )}

              <section className={styles.seccion} aria-labelledby="grupo-feed">
                <h2 id="grupo-feed" className={styles.rotulo}>
                  Lo último del grupo
                </h2>
                {feed.estado === "ok" ? (
                  <Feed inicial={feed.datos} hoy={hoy} pagina={PAGINA_DEL_FEED} />
                ) : feed.estado === "fallo" ? (
                  <LecturaFallida titulo="No se pudieron cargar los entrenos del grupo" />
                ) : (
                  <InvitacionACompartir
                    titulo="Quien comparte, ve"
                    texto="Para ver los entrenos de tus compañeros, aplaudir y comentar, comparte también los tuyos."
                    esMenor={feed.estado === "menor"}
                  />
                )}
              </section>

              {vitrina.estado === "ok" ? (
                <Vitrina vitrina={vitrina.datos} seriesFallo={vitrina.datos.seriesFallo} />
              ) : (
                <LecturaFallida titulo="No se pudieron cargar tus insignias" />
              )}
            </div>
          </Page>
        </Pantalla>
      </div>
    </AjustesDelGrupo>
  );
}
