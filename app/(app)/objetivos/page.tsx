import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { requireAthlete } from "@/lib/auth";
import { fetchMyGoalEvents, type GoalEvent } from "@/lib/athlete/goal-events";
import { eventCountdownLabel, todayIso } from "@/lib/athlete/agenda";
import { carreraDelHero, diasHasta } from "@/lib/athlete/carrera-objetivo";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { EventRow } from "./event-row";
import { NuevoObjetivo } from "./nuevo-objetivo";
import s from "./objetivos.module.css";
import ajustes from "@/components/cuenta/ajustes.module.css";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { IR_AL_DETALLE, Pantalla } from "@/components/layout/transiciones";
import { buttonClassName } from "@/components/ui/button-clases";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";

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
 * «Objetivos» con Amanecer (2-nov-2026): el cielo arriba y, sobre él, la
 * carrera objetivo en un hero de vidrio (nombre en display, cuenta atrás en
 * grande, fecha). Debajo, las demás en una lista de vidrio y el alta, cerrada
 * tras «Añadir objetivo». En el iPad apaisado (1280+), dos columnas: las próximas a la
 * izquierda; el alta y las pasadas a la derecha.
 *
 * Cuál va en el hero lo decide `carreraDelHero` (la A más cercana; si no hay,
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

  const lista = (eventos: GoalEvent[], pasada = false) => (
    <ul className={cn("vidrio", s.lista)}>
      {eventos.map((e) => (
        <EventRow
          key={e.id}
          event={e}
          relative={eventCountdownLabel(e.event_date, today)}
          dateLabel={formatDateLong(e.event_date)}
          pasada={pasada}
        />
      ))}
    </ul>
  );

  return (
    <Pantalla entrada="escalonada">
      <Cielo>
        <Page>
          <EntradaEscalonada className={s.pantalla}>
            <header className={`cabecera-marca ${s.cabecera}`}>
              <VolverAAjustes />
              <h1 className={s.titulo}>Objetivos</h1>
              {/* Una línea bajo el título, como sus hermanas de Ajustes
                  (Disponibilidad, Zonas, Integraciones). Pulido 9-nov, C-15. */}
              <p className={ajustes.descripcion}>Las carreras hacia las que se ordena tu plan.</p>
            </header>

            {lecturaFallida ? (
              <LecturaFallida titulo="No hemos podido cargar tus objetivos" />
            ) : delHero ? (
              <EventRow
                event={delHero.carrera}
                relative={eventCountdownLabel(delHero.carrera.event_date, today)}
                dateLabel={formatDateLong(delHero.carrera.event_date)}
                hero={{ objetivo: delHero.objetivo, dias: diasHasta(delHero.carrera.event_date, today) }}
              />
            ) : (
              // El estado vacío es una tarjeta con su icono, su porqué y la
              // acción dentro (pulido 9-nov, C-15): antes era una línea suelta
              // sobre 600 px de nada.
              <section className={cn("vidrio", s.vacio)} aria-labelledby="objetivos-vacio">
                <Trophy className={s.vacioIcono} aria-hidden />
                <h2 id="objetivos-vacio" className={s.vacioTitulo}>
                  Ninguna carrera apuntada
                </h2>
                <p className={s.vacioTexto}>Apunta la que preparas y tu entrenador ordenará el plan hacia ella.</p>
                <NuevoObjetivo dentroDelVacio abiertoAlEntrar={abrirAlta} />
              </section>
            )}

            {/* «Preparar carrera»: el informe del día de la carrera (comer y beber, ritmo,
                avituallamientos y los días previos). Secundario: el gesto principal de
                la pantalla sigue siendo «Añadir objetivo». */}
            {!lecturaFallida ? (
              <Link
                href="/preparar-carrera"
                transitionTypes={IR_AL_DETALLE}
                className={cn(buttonClassName({ variant: "outline", size: "lg" }), "sm:w-auto sm:justify-self-start")}
              >
                Preparar una carrera
              </Link>
            ) : null}

            {/* Solo con algo dentro (21-dic-2026): sin próximas, el alta y las
                pasadas iban a la columna izquierda y la derecha quedaba en
                blanco; sin nada, la rejilla vacía sumaba otro hueco al final. */}
            {future.length > 0 || delHero || lecturaFallida || past.length > 0 ? (
              <div className={s.columnas}>
                {future.length > 0 && (
                  <section className={s.columna} aria-labelledby="objetivos-proximas">
                    <h2 id="objetivos-proximas" className="rotulo mb-1">
                      Próximas
                    </h2>
                    {lista(future)}
                  </section>
                )}
                {delHero || lecturaFallida || past.length > 0 ? (
                  <div className={s.columna}>
                    {delHero || lecturaFallida ? <NuevoObjetivo abiertoAlEntrar={abrirAlta} /> : null}
                    {past.length > 0 && (
                      <section className={s.columna} aria-labelledby="objetivos-pasadas">
                        <h2 id="objetivos-pasadas" className="rotulo mb-1">
                          Pasadas
                        </h2>
                        {lista(past, true)}
                      </section>
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Objetivos" };
