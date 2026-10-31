import { Deck, Page, Prose } from "@/components/layout/layouts";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { requireAthlete } from "@/lib/auth";
import { fetchMyGoalEvents, type GoalEvent } from "@/lib/athlete/goal-events";
import { eventCountdownLabel, todayIso } from "@/lib/athlete/agenda";
import { createClient } from "@/lib/supabase/server";

import { EventRow } from "./event-row";
import { NuevoObjetivo } from "./nuevo-objetivo";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { Pantalla } from "@/components/layout/transiciones";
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
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ ESTA PANTALLA SE COMPONE ASÍ (rediseño por ancho, fase de rutas)
 * ─────────────────────────────────────────────────────────────────────────
 * Esta ruta padecía la «enfermedad B» del informe de auditoría: no se estiraba
 * sin freno, se ahogaba. Todo vivía dentro de un `mx-auto w-full max-w-2xl`
 * —672px— así que a 1440px de ventana dejaba 336px de canalón muerto POR LADO.
 * No se veía rota; se veía desaprovechada.
 *
 * La página tiene DOS materias distintas y por eso lleva DOS primitivas:
 *
 *  · El alta va en `<Prose>` (48ch = 509,17px medidos, a partir de 640px),
 *    cerrada tras «Añadir objetivo» (`nuevo-objetivo.tsx`) y DEBAJO de la
 *    lista: la pantalla dice primero qué tienes apuntado. Un formulario es
 *    texto seguido con huecos: manda la medida de lectura, no el monitor.
 *
 *  · Las carreras van en `<Deck>`: son tarjetas IGUALES, que es literalmente
 *    para lo que existe la baraja. Medido con la barra lateral descontada: 1
 *    columna hasta 640, 2 de 288-480px hasta 1370 y 3 de 363px a 1440. Cada
 *    ficha queda en un ancho donde el nombre de la carrera, su fecha y sus dos
 *    botones se leen juntos, en vez de una fila de 1136px con el nombre pegado
 *    al borde izquierdo y «Eliminar» a un palmo largo de distancia — que es el
 *    mismo defecto del chevron huérfano que /ajustes y /perfil arrastraban.
 *
 * A 390px NO se mueve un píxel: `<Page>` pinta el mismo `px-4 py-6` que había
 * escrito a mano, `<Prose>` no acota nada por debajo de 1024 y el hueco de
 * `<Deck>` en móvil (12px) es exactamente el `gap-3` que tenían las dos listas.
 */
export default async function ObjetivosPage() {
  const athlete = await requireAthlete();
  const supabase = await createClient();
  const today = todayIso();

  // Carga eventos de los próximos 12 meses (futureOnly) + pasados recientes
  // por si el atleta quiere repasar lo hecho. Para mantenerlo simple: mostramos
  // todos los del atleta ordenados por fecha; el chip "Pasado" diferencia.
  const leidos = await fetchMyGoalEvents(supabase, athlete.id);
  const lecturaFallida = leidos === null;
  const events = leidos ?? [];

  const future = events.filter((e) => e.event_date >= today);
  const past = events.filter((e) => e.event_date < today);

  const rotulo = "mb-3 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]";
  const lista = (eventos: GoalEvent[]) => (
    <Deck>
      {/* `display: contents`: los <li> son casillas de la rejilla del `<Deck>`
          y la lista se sigue anunciando como lista de N elementos. */}
      <ul className="contents">
        {eventos.map((e) => (
          <EventRow
            key={e.id}
            event={e}
            relative={eventCountdownLabel(e.event_date, today)}
            dateLabel={formatDateLong(e.event_date)}
          />
        ))}
      </ul>
    </Deck>
  );

  return (
    <Pantalla entrada="escalonada">
      <Page>
        <EntradaEscalonada className="contents">
          <VolverAAjustes />
          <h1 className="mb-6 text-[length:var(--fs-8)] font-bold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
            Objetivos
          </h1>

          {/* Primero lo que ya tienes apuntado; el alta, debajo y cerrada. */}
          {lecturaFallida ? (
            <div className="mb-6">
              <LecturaFallida titulo="No hemos podido cargar tus objetivos" />
            </div>
          ) : future.length === 0 ? (
            <p className="mb-6 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
              Ninguna carrera apuntada.
            </p>
          ) : (
            <section className="mb-6">
              <h2 className={rotulo}>Próximos</h2>
              {lista(future)}
            </section>
          )}

          <Prose className="mb-8 flex flex-col">
            <NuevoObjetivo />
          </Prose>

          {past.length > 0 && (
            <section>
              <h2 className={rotulo}>Pasados</h2>
              {lista(past.slice().reverse())}
            </section>
          )}
        </EntradaEscalonada>
      </Page>
    </Pantalla>
  );
}
