import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { Compartido, IR_AL_DETALLE, nombreCompartido, Pantalla } from "@/components/layout/transiciones";
import ajustes from "@/components/cuenta/ajustes.module.css";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import {
  CLASE_LISTA,
  CLASE_ROTULO,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFormulario as f,
} from "@/components/cuenta/lista-de-ajustes";
import { buttonClassName } from "@/components/ui/button-clases";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { requireAthlete } from "@/lib/auth";
import { fetchMyGoalEvents, type GoalEvent } from "@/lib/athlete/goal-events";
import { eventCountdownLabel, todayIso } from "@/lib/athlete/agenda";
import { carreraDelHero, diasHasta } from "@/lib/athlete/carrera-objetivo";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { AvisoDeObjetivos, ConAvisoDeObjetivos } from "./aviso-de-objetivos";
import { EventRow } from "./event-row";
import { NuevoObjetivo } from "./nuevo-objetivo";
import o from "./objetivos.module.css";

const MONTHS_LONG = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`;
}

/**
 * «Objetivos», con la base de iPhone (23-dic-2026): una lista agrupada como
 * las de Ajustes. Arriba, la cabecera común de las subpantallas; debajo, el
 * grupo de la carrera objetivo (su nombre, la fecha y, a la derecha, los días
 * que faltan), el de las próximas, los dos botones de la pantalla y, al final,
 * las pasadas. El alta y la edición se abren en una hoja. Del 2-nov al 23-dic
 * fue la de Amanecer: un hero de vidrio con el nombre en display y dos
 * columnas en el iPad apaisado.
 *
 * Cuál va destacada lo decide `carreraDelHero` (la A más cercana; si no hay,
 * la que viene) y no sale repetida en la lista.
 */
export default async function ObjetivosPage({
  searchParams,
}: {
  searchParams: Promise<{ nuevo?: string }>;
}) {
  // `?nuevo=1` (el «Añadir» de Hoy y la fila de Ajustes sin carrera): el alta
  // llega ya abierta, sin el toque de «Añadir objetivo» (plan de intuitividad, P4).
  const abrirAlta = (await searchParams).nuevo === "1";
  const athlete = await requireAthlete();
  const supabase = await createClient();
  const today = todayIso();

  // Todas las del atleta (las suyas y las de su grupo), ordenadas por fecha.
  const leidos = await fetchMyGoalEvents(supabase, athlete.id);
  const lecturaFallida = leidos === null;
  const events = leidos ?? [];

  const delHero = carreraDelHero(events, today);
  const future = events.filter((e) => e.event_date >= today && e.id !== delHero?.carrera.id);
  const past = events.filter((e) => e.event_date < today).reverse();

  const filas = (eventos: GoalEvent[], pasada = false) =>
    eventos.map((e) => (
      <EventRow
        key={e.id}
        event={e}
        relative={eventCountdownLabel(e.event_date, today)}
        dateLabel={formatDateLong(e.event_date)}
        pasada={pasada}
      />
    ));

  return (
    <Pantalla entrada="escalonada">
      <Cielo alto="corto">
        <Page>
          <EntradaEscalonada className="contents">
            <CabeceraDeAjustes
              volver
              titulo="Objetivos"
              descripcion="Las carreras hacia las que se ordena tu plan."
            />

            <ConAvisoDeObjetivos>
              <GruposDeAjustes>
                {lecturaFallida ? (
                  <GrupoDeAjustes id="objetivos-fallo" className="pt-2.5!">
                    <LecturaFallida titulo="No hemos podido cargar tus objetivos" className="border-0" />
                  </GrupoDeAjustes>
                ) : delHero ? (
                  <GrupoDeCarreras
                    id="objetivos-destacada"
                    titulo={delHero.objetivo ? "Tu carrera objetivo" : "Tu próxima carrera"}
                  >
                    <EventRow
                      event={delHero.carrera}
                      relative={eventCountdownLabel(delHero.carrera.event_date, today)}
                      dateLabel={formatDateLong(delHero.carrera.event_date)}
                      hero={{ objetivo: delHero.objetivo, dias: diasHasta(delHero.carrera.event_date, today) }}
                    />
                  </GrupoDeCarreras>
                ) : (
                  // Sin carreras por delante: una tarjeta lisa con qué es, por
                  // qué importa y el botón para apuntar la primera.
                  <section aria-labelledby="objetivos-vacio" className={o.primero}>
                    <div className={CLASE_LISTA}>
                      {/* Una sola caja dentro: la tarjeta del kit pone filete entre sus hijos. */}
                      <div className={o.vacio}>
                        <h2 id="objetivos-vacio" className={o.vacioTitulo}>
                          Ninguna carrera apuntada
                        </h2>
                        <p className={o.vacioTexto}>
                          Apunta la que preparas y tu entrenador ordenará el plan hacia ella.
                        </p>
                        <NuevoObjetivo abiertoAlEntrar={abrirAlta} />
                      </div>
                    </div>
                  </section>
                )}

                {future.length > 0 ? (
                  <GrupoDeCarreras id="objetivos-proximas" titulo="Próximas">
                    {filas(future)}
                  </GrupoDeCarreras>
                ) : null}

                {/* Los dos botones de la pantalla. «Añadir objetivo» es el
                    principal (sin carreras va dentro de la tarjeta de arriba);
                    «Preparar una carrera», el informe del día de la carrera
                    (comer y beber, ritmo, avituallamientos y los días previos),
                    el secundario. Debajo, lo último que ha pasado. */}
                <div className={f.acciones}>
                  {delHero || lecturaFallida ? <NuevoObjetivo abiertoAlEntrar={abrirAlta} /> : null}
                  {!lecturaFallida ? (
                    // El botón se abre en la cabecera de la pantalla a la que lleva.
                    <Compartido nombre={nombreCompartido.prepararCarrera} seAbre>
                      <Link
                        href="/preparar-carrera"
                        transitionTypes={IR_AL_DETALLE}
                        className={buttonClassName({ variant: "outline", size: "grande" })}
                      >
                        Preparar una carrera
                      </Link>
                    </Compartido>
                  ) : null}
                  <AvisoDeObjetivos />
                </div>

                {past.length > 0 ? (
                  <GrupoDeCarreras id="objetivos-pasadas" titulo="Pasadas">
                    {filas(past, true)}
                  </GrupoDeCarreras>
                ) : null}
              </GruposDeAjustes>
            </ConAvisoDeObjetivos>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

/**
 * Un grupo de carreras: el rótulo fuera y la tarjeta lisa del kit con una fila
 * por carrera (`<EventRow>`, que es un `<li>`). No es `<GrupoDeAjustes>` porque
 * su tarjeta recorta lo que se sale, y el menú «⋯» de cada carrera se abre
 * fuera de su fila (`.listaAbierta`).
 */
function GrupoDeCarreras({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={ajustes.grupo}>
      <h2 id={id} className={CLASE_ROTULO}>
        {titulo}
      </h2>
      <ul className={cn(CLASE_LISTA, o.listaAbierta)}>{children}</ul>
    </section>
  );
}

export const metadata: Metadata = { title: "Objetivos" };
