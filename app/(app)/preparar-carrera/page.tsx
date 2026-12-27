import type { Metadata } from "next";
import Link from "next/link";

import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { EnlaceQueViaja } from "@/components/layout/titulo-que-viaja";
import { Compartido, IR_AL_DETALLE, nombreCompartido, Pantalla, VOLVER } from "@/components/layout/transiciones";
import { ElegirDelCatalogo, type CarreraDelCatalogo } from "@/components/preparacion-carrera/elegir-del-catalogo";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { todayIso } from "@/lib/athlete/agenda";
import { requireAthlete } from "@/lib/auth";
import { vueltaDesde } from "@/lib/avisos/destinos";
import { carrerasParaPreparar, estadoParaElAtleta, nombresDeLasCarreras, type EstadoParaElAtleta } from "@/lib/preparacion-carrera/del-atleta";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import { leerMisInformes } from "@/lib/preparacion-carrera/mis-informes-queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/**
 * `/preparar-carrera` — «PREPARAR CARRERA» en Nexo: sus informes (del más
 * próximo al más lejano) y la carrera para uno nuevo, de sus objetivos que su
 * entrenador enlazó al catálogo o del catálogo común. Se llega desde
 * /objetivos, o desde un aviso (`?desde=avisos`): la vuelta dice y lleva a
 * donde se vino (`vueltaDesde`). Nexo PIDE: el estado de cada uno sale de `estadoParaElAtleta`
 * con las columnas del ciclo de su propia fila (esperando, listo, actualizado
 * = más de una entrega, cambio pedido o rechazado con su motivo; MOTOR-UNICO §6). Sin la migración aplicada, lo dice (nunca «no hay nada»).
 */

export const metadata: Metadata = { title: "Preparar carrera" };

const INSIGNIA: Record<EstadoParaElAtleta["clave"], { texto: string; tono: "success" | "warning" | "info" | "neutral" }> = {
  esperando: { texto: "Esperando a tu entrenador", tono: "warning" },
  listo: { texto: "Listo", tono: "success" },
  actualizado: { texto: "Actualizado", tono: "success" },
  cambio_pedido: { texto: "Listo · cambio pedido", tono: "info" },
  rechazado: { texto: "No lo va a preparar", tono: "neutral" },
};

function EstadoDelInforme({ e }: { e: EstadoParaElAtleta }) {
  const { texto, tono } = INSIGNIA[e.clave];
  return <Badge tone={tono}>{texto}</Badge>;
}

/** La vuelta de siempre: se llega desde Objetivos. */
const VUELTA_A_OBJETIVOS = { href: "/objetivos", texto: "Objetivos" } as const;

export default async function PrepararCarreraPage({ searchParams }: { searchParams: Promise<{ desde?: string | string[] }> }) {
  const { desde } = await searchParams;
  const vuelta = vueltaDesde(desde) ?? VUELTA_A_OBJETIVOS;
  const atleta = await requireAthlete();
  const supabase = await createClient();
  const hoy = todayIso();
  const [informes, carreras] = await Promise.all([leerMisInformes(supabase, [atleta.id]), carrerasParaPreparar(supabase, atleta.id, hoy)]);
  const sinActivar = (!informes.ok && informes.sinActivar) || (!carreras.ok && carreras.sinActivar);
  const vivos = informes.ok ? informes.datos.filter((i) => !i.fecha_carrera || i.fecha_carrera >= hoy) : [];
  // Lo que aún no tiene nada aprobado no trae la foto de la carrera: su nombre, del catálogo.
  const sinNombre = vivos.filter((i) => !i.entradas.carrera?.nombre && i.catalogo_id).map((i) => i.catalogo_id!);
  const nombres = await nombresDeLasCarreras(supabase, sinNombre);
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
            <Compartido nombre={nombreCompartido.prepararCarrera} seAbre>
              <header className={`cabecera-marca ${s.cabecera}`}>
                <Link
                  href={vuelta.href}
                  transitionTypes={VOLVER}
                  className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radio-pildora)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--cielo-tx)] pulsable"
                >
                  <Icon name="atras" className="size-5" aria-hidden />
                  {vuelta.texto}
                </Link>
                <h1 className={s.titulo}>Preparar carrera</h1>
                <p className={s.descripcion}>Tu informe para el día, preparado por tu entrenador: comer y beber, ritmo, avituallamientos y los días previos.</p>
              </header>
            </Compartido>

            {sinActivar ? (
              <LecturaFallida titulo="Aún no está disponible" descripcion="Preparar carrera llega en breve. Cuando esté, aparecerán aquí las carreras del catálogo." />
            ) : !informes.ok || !carreras.ok ? (
              <LecturaFallida titulo="No hemos podido cargar las carreras" />
            ) : (
              <div className={s.columnas}>
                {/* Sin informes ni objetivos (atleta nuevo), la columna de la
                    izquierda no existe: antes quedaba en blanco y «Del
                    catálogo» caía en la mitad derecha. */}
                {vivos.length > 0 || carreras.datos.objetivos.length > 0 ? (
                  <div className={s.bloque}>
                    {vivos.length > 0 ? (
                      <section className={s.bloque} aria-labelledby="pc-informes">
                        <h2 id="pc-informes" className="rotulo mb-1">
                          Tus informes
                        </h2>
                        <ul className={cn("vidrio", s.lista)}>
                          {vivos.map((i) => {
                            const e = estadoParaElAtleta(i);
                            const motivo = "motivo" in e ? e.motivo : null;
                            const nombre = i.entradas.carrera?.nombre ?? (i.catalogo_id ? nombres.get(i.catalogo_id) : null) ?? "Carrera";
                            return (
                              <li key={i.id}>
                                <EnlaceQueViaja
                                  viaja={{ nombre: nombreCompartido.informe(i.id), texto: nombre }}
                                  href={`/informe-carrera/${i.id}`}
                                  transitionTypes={IR_AL_DETALLE}
                                  className={cn(s.fila, "pulsable")}
                                >
                                  <Compartido nombre={nombreCompartido.informe(i.id)}>
                                    <span className={s.filaNombre}>{nombre}</span>
                                  </Compartido>
                                  <span className={s.meta}>{fmtFecha(i.fecha_carrera, true, false)}</span>
                                  {motivo ? <span className={s.meta}>{motivo}</span> : null}
                                  <span className={s.estado}>
                                    <EstadoDelInforme e={e} />
                                  </span>
                                </EnlaceQueViaja>
                              </li>
                            );
                          })}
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
                              <EnlaceQueViaja
                                viaja={{ nombre: nombreCompartido.carrera(o.carreraId), texto: o.nombre }}
                                href={`/preparar-carrera/nuevo?catalogo=${o.catalogoId}&carrera=${o.carreraId}`}
                                transitionTypes={IR_AL_DETALLE}
                                className={cn(s.fila, "pulsable")}
                              >
                                <Compartido nombre={nombreCompartido.carrera(o.carreraId)}>
                                  <span className={s.filaNombre}>{o.nombre}</span>
                                </Compartido>
                                <span className={s.meta}>{fmtFecha(o.fecha, true, false)}</span>
                                <span className={s.estado}>
                                  <Badge tone="brand">{o.prioridad}</Badge>
                                </span>
                              </EnlaceQueViaja>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ) : null}
                  </div>
                ) : null}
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
