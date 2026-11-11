import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import {
  AjustesDelGrupo,
  BotonAjustesDelGrupo,
  InvitacionACompartir,
} from "@/components/grupo-social/ajustes-del-grupo";
import { CabeceraDelGrupo } from "@/components/grupo-social/cabecera";
import { HojasDelGrupo } from "@/components/grupo-social/hojas-del-grupo";
import { BloqueDelFeed, Feed } from "@/components/grupo-social/feed";
import { MetaComun } from "@/components/grupo-social/meta-comun";
import { MetasDelMes } from "@/components/grupo-social/metas-del-mes";
import { Rankings } from "@/components/grupo-social/rankings";
import { SelectorDeVista } from "@/components/grupo-social/selector-de-vista";
import { AnunciosDelEntrenador } from "@/components/grupo-social/anuncios-del-entrenador";
import { firmarFotos, leerAnunciosFijados } from "@/lib/grupo-chat/lecturas";
import { Vitrina } from "@/components/grupo-social/vitrina";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  PAGINA_DEL_FEED,
  leerFeed,
  leerMeta,
  leerMiGrupo,
  leerRankings,
  leerVitrina,
} from "@/lib/grupo-social/lecturas";
import { mesesAMostrar } from "@/lib/grupo-social/metas-mes";
import { leerHistorialDeMetas, leerMetasMes } from "@/lib/grupo-social/metas-mes-lecturas";
import { comparteAlgo, hayQuePedirConsentimiento, type Lectura } from "@/lib/grupo-social/pantalla";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";

import styles from "@/components/grupo-social/grupo.module.css";

export const metadata: Metadata = { title: "Grupo" };

/**
 * `/grupo` — la sección social del grupo (spec
 * `entrenos-online/docs/specs/grupo-social/PLAN.md`). La pestaña «Grupo» de la
 * barra abre aquí; arriba, el selector Grupo · Entrenador (`/coach`, el chat).
 *
 * De arriba abajo, con Amanecer (2-nov-2026): el cielo con «Tu grupo», el
 * selector, los anuncios del entrenador (fijados en el chat del grupo desde el
 * 11-nov; se leen de allí), la meta común, los rankings de la
 * semana, el feed y mis insignias, cada uno en su vidrio; el consentimiento,
 * en una hoja. Cada pieza se lee por su RPC (`lib/grupo-social/lecturas.ts`)
 * y se pinta según su `Lectura`: «no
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
        <Cielo>
          <Page>
            <div className={styles.columna}>
              <CabeceraDelGrupo />
              <LecturaFallida titulo="No se pudo cargar tu grupo" />
              <Link href="/coach" className={styles.enlace}>
                Ir al chat con tu entrenador
              </Link>
            </div>
          </Page>
        </Cielo>
      </Pantalla>
    );
  }

  const a = grupo.ajustes;
  const hoy = hoyEnMadrid();
  const veFeed = a.comparte_entrenos && !a.es_menor;
  const veRankings = a.en_rankings && !a.es_menor;

  // En paralelo. Lo que la base no le dejaría ver (reciprocidad, menor) ni se pide.
  const meses = mesesAMostrar(hoy);
  // Las metas del mes alimentan también la vitrina («Meta del mes» en camino y próxima).
  const metasMesP = leerMetasMes(supabase);
  const [anuncios, meta, metasMes, metasCerrado, rankings, feed, vitrina, historialMetas] = await Promise.all([
    leerAnunciosFijados(supabase, null),
    leerMeta(supabase),
    metasMesP,
    meses.cerrado ? leerMetasMes(supabase, meses.cerrado) : Promise.resolve(null),
    veRankings ? leerRankings(supabase) : Promise.resolve<Lectura<never>>({ estado: a.es_menor ? "menor" : "reciprocidad" }),
    veFeed ? leerFeed(supabase, null) : Promise.resolve<Lectura<never>>({ estado: a.es_menor ? "menor" : "reciprocidad" }),
    metasMesP.then((m) => leerVitrina(supabase, a.athlete_id, hoy, m.estado === "ok" ? m.datos : [])),
    leerHistorialDeMetas(supabase),
  ]);

  const fotosDeAnuncios =
    anuncios.estado === "ok" ? await firmarFotos(supabase, anuncios.datos.map((x) => x.adjuntoPath ?? "").filter(Boolean)) : {};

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
      {/* UN solo hijo para la rejilla del shell (`.scroll`): el lienzo del cielo
          (las hojas, fuera de él, solo se montan abiertas: `hojas-del-grupo.tsx`).
          El selector va FUERA de <Pantalla>: al pasar a /coach no se funde, solo
          se desliza su pastilla (el chat lo pinta en su ranura `arriba`). */}
      <HojasDelGrupo>
        <Cielo>
          <SelectorDeVista vista="grupo" />
          <Pantalla entrada="escalonada">
            <Page>
              <EntradaEscalonada className={styles.columna}>
                <CabeceraDelGrupo
                  nombre={a.group_nombre}
                  estado={
                    a.es_menor
                      ? "Lees los anuncios, el chat y la meta del grupo."
                      : comparteAlgo(a)
                        ? "Compartes con tu grupo."
                        : "No compartes nada con tu grupo."
                  }
                  accion={<BotonAjustesDelGrupo />}
                />

                {anuncios.estado === "ok" ? (
                  <AnunciosDelEntrenador anuncios={anuncios.datos} fotos={fotosDeAnuncios} />
                ) : anuncios.estado === "error" ? (
                  <LecturaFallida titulo="No se pudieron cargar los anuncios de tu entrenador" />
                ) : null}

                {meta.estado === "ok" ? (
                  meta.datos ? (
                    <MetaComun meta={meta.datos} />
                  ) : null
                ) : (
                  <LecturaFallida titulo="No se pudo cargar la meta del grupo" />
                )}

                {metasMes.estado === "ok" ? (
                  <MetasDelMes
                    actual={metasMes.datos}
                    cerrado={metasCerrado?.estado === "ok" ? metasCerrado.datos : null}
                    historial={historialMetas.estado === "ok" ? historialMetas.datos : []}
                    hoy={hoy}
                  />
                ) : metasMes.estado === "fallo" ? (
                  <LecturaFallida titulo="No se pudieron cargar las metas del mes" />
                ) : null}

                {rankings.estado === "ok" ? (
                  <Rankings filas={rankings.datos} />
                ) : rankings.estado === "fallo" ? (
                  <LecturaFallida titulo="No se pudieron cargar los rankings" />
                ) : (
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
                )}

                {feed.estado === "ok" ? (
                  <Feed inicial={feed.datos} hoy={hoy} pagina={PAGINA_DEL_FEED} />
                ) : feed.estado === "fallo" ? (
                  <LecturaFallida titulo="No se pudieron cargar los entrenos del grupo" />
                ) : (
                  <BloqueDelFeed>
                    <InvitacionACompartir
                      titulo="Quien comparte, ve"
                      texto="Para ver los entrenos de tus compañeros, aplaudir y comentar, comparte también los tuyos."
                      esMenor={feed.estado === "menor"}
                    />
                  </BloqueDelFeed>
                )}

                {vitrina.estado === "ok" ? (
                  <Vitrina vitrina={vitrina.datos} seriesFallo={vitrina.datos.seriesFallo} />
                ) : (
                  <LecturaFallida titulo="No se pudieron cargar tus insignias" />
                )}
              </EntradaEscalonada>
            </Page>
          </Pantalla>
        </Cielo>
      </HojasDelGrupo>
    </AjustesDelGrupo>
  );
}
