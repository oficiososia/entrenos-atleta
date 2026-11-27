import type { Metadata } from "next";
import Link from "next/link";

import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { IR_AL_DETALLE, Pantalla, VOLVER } from "@/components/layout/transiciones";
import { ElegirDelCatalogo, type CarreraDelCatalogo } from "@/components/preparacion-carrera/elegir-del-catalogo";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { todayIso } from "@/lib/athlete/agenda";
import { requireAthlete } from "@/lib/auth";
import { carrerasParaPreparar } from "@/lib/preparacion-carrera/del-atleta";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import { leerMisInformes } from "@/lib/preparacion-carrera/mis-informes-queries";
import type { InformeDeCarrera } from "@/lib/preparacion-carrera/modelo";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/**
 * `/preparar-carrera` — «PREPARAR CARRERA» en Nexo: sus informes (del más
 * próximo al más lejano) y la carrera para uno nuevo, de sus objetivos que su
 * entrenador enlazó al catálogo o del catálogo común. Se llega desde
 * /objetivos. Sin la migración aplicada, lo dice (nunca «no hay nada»).
 */

export const metadata: Metadata = { title: "Preparar carrera" };

function EstadoDelInforme({ i }: { i: InformeDeCarrera }) {
  if (i.estado === "listo") return <Badge tone={i.clima_origen === "prevision" ? "success" : "default"}>{i.clima_origen === "prevision" ? "Con la previsión" : "Listo"}</Badge>;
  if (i.estado === "error") return <Badge tone="danger">No salió</Badge>;
  return <Badge tone="warning">Preparando</Badge>;
}

export default async function PrepararCarreraPage() {
  const atleta = await requireAthlete();
  const supabase = await createClient();
  const hoy = todayIso();
  const [informes, carreras] = await Promise.all([leerMisInformes(supabase, [atleta.id]), carrerasParaPreparar(supabase, atleta.id, hoy)]);
  const sinActivar = (!informes.ok && informes.sinActivar) || (!carreras.ok && carreras.sinActivar);
  const vivos = informes.ok ? informes.datos.filter((i) => !i.fecha_carrera || i.fecha_carrera >= hoy) : [];
  const catalogo: CarreraDelCatalogo[] = carreras.ok
    ? carreras.datos.catalogo.map((c) => ({
        id: c.id,
        nombre: c.nombre,
        fecha: c.fecha,
        fechaLegible: fmtFecha(c.fecha, true, false),
        ciudad: c.ciudad,
        pais: c.pais,
        deporte: c.deporte,
        distancia: c.distancia,
      }))
    : [];

  return (
    <Pantalla entrada="escalonada">
      <Cielo>
        <Page>
          <EntradaEscalonada className={s.pantalla}>
            <header className={s.cabecera}>
              <Link
                href="/objetivos"
                transitionTypes={VOLVER}
                className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radio-pildora)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--cielo-tx)] pulsable"
              >
                <Icon name="atras" className="size-5" aria-hidden />
                Objetivos
              </Link>
              <h1 className={s.titulo}>Preparar carrera</h1>
              <p className={s.descripcion}>Tu informe para el día: comer y beber, ritmo, avituallamientos y los días previos. Se rehace solo con la previsión del tiempo una semana antes.</p>
            </header>

            {sinActivar ? (
              <LecturaFallida titulo="Aún no está disponible" descripcion="Preparar carrera llega en breve. Cuando esté, aparecerán aquí las carreras del catálogo." />
            ) : !informes.ok || !carreras.ok ? (
              <LecturaFallida titulo="No hemos podido cargar las carreras" />
            ) : (
              <div className={s.columnas}>
                <div className={s.bloque}>
                  {vivos.length > 0 ? (
                    <section className={s.bloque} aria-labelledby="pc-informes">
                      <h2 id="pc-informes" className="rotulo mb-1">
                        Tus informes
                      </h2>
                      <ul className={cn("vidrio", s.lista)}>
                        {vivos.map((i) => (
                          <li key={i.id}>
                            <Link href={`/informe-carrera/${i.id}`} transitionTypes={IR_AL_DETALLE} className={cn(s.fila, "pulsable")}>
                              <span className={s.filaNombre}>{i.entradas.carrera?.nombre ?? "Carrera"}</span>
                              <span className={s.meta}>{fmtFecha(i.fecha_carrera, true, false)}</span>
                              <span className={s.estado}>
                                <EstadoDelInforme i={i} />
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                  {carreras.datos.objetivos.length > 0 ? (
                    <section className={s.bloque} aria-labelledby="pc-objetivos">
                      <h2 id="pc-objetivos" className="rotulo mb-1">
                        De tus objetivos
                      </h2>
                      <ul className={cn("vidrio", s.lista)}>
                        {carreras.datos.objetivos.map((o) => (
                          <li key={o.carreraId}>
                            <Link href={`/preparar-carrera/nuevo?catalogo=${o.catalogoId}&carrera=${o.carreraId}`} transitionTypes={IR_AL_DETALLE} className={cn(s.fila, "pulsable")}>
                              <span className={s.filaNombre}>{o.nombre}</span>
                              <span className={s.meta}>{fmtFecha(o.fecha, true, false)}</span>
                              <span className={s.estado}>
                                <Badge tone="brand">{o.prioridad}</Badge>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                </div>
                <section className={s.bloque} aria-labelledby="pc-catalogo">
                  <h2 id="pc-catalogo" className="rotulo mb-1">
                    Del catálogo
                  </h2>
                  <ElegirDelCatalogo carreras={catalogo} />
                </section>
              </div>
            )}
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
