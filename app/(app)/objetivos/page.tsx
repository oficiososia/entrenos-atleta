import { Trophy } from "lucide-react";

import { Deck, Page, Prose } from "@/components/layout/layouts";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { requireAthlete } from "@/lib/auth";
import { fetchMyGoalEvents, type GoalEvent } from "@/lib/athlete/goal-events";
import { eventCountdownLabel, todayIso } from "@/lib/athlete/agenda";
import { createClient } from "@/lib/supabase/server";

import { EventForm } from "./event-form";
import { EventRow } from "./event-row";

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
 *  · El formulario de alta va en `<Prose>` (48ch = 509,17px medidos, a partir
 *    de 640px). Un formulario es texto seguido con huecos: la medida de
 *    lectura es la que manda, no el ancho del monitor. Estirarlo a los 1136px
 *    de contenido útil que da `<Page>` a 1440 sería poner un `<select>` de
 *    seis opciones —«Media maratón», «Olímpico»…— sobre un riel de más de un
 *    metro de píxeles. Ese es justo el defecto que este rediseño persigue, no
 *    uno que repetir. Y de ese mismo número sale que el formulario NO se parta
 *    en dos columnas dentro: el porqué, medido, en `event-form.tsx`.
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

  return (
    <Page>
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Trophy
            className="size-5 text-[color:var(--color-brand)]"
            aria-hidden
          />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
            Objetivos
          </h1>
          {/* 60ch (`--layout-measure-desc`) y no el ancho del lienzo. Medido en
              la línea base: esta frase daba 84 caracteres en una sola línea de
              539px, y con el tope de `<Page>` suelto llegaría a 1136px, o sea
              a ~180 caracteres. El tope entra en `sm:` —no en `lg:`— porque el
              escalón que más daño hace es el de tablet: a 834px de ventana el
              contenido útil son 786px y esta misma frase se leería de un tirón
              de borde a borde. Por debajo de 640 no muerde: a 390px el texto
              ya solo dispone de 358px. */}
          <p className="text-sm text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
            Carreras A/B/C y tests planificados. Sirven para enfocar el bloque
            de entrenamiento.
          </p>
        </div>
      </header>

      {/* El alta de una carrera es un formulario, así que va a medida de
          lectura y deja libre lo que queda a su derecha. `<Prose>` no se centra
          a sí mismo a propósito: vive dentro de `<Page>`, que ya está centrado.
          El `mb-6` es el que llevaba la tarjeta; se sube al envoltorio para que
          la separación siga siendo de 24px y no dependa del colapso de
          márgenes. */}
      <Prose className="mb-6">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-semibold text-[color:var(--color-fg)]">
              Añadir nuevo evento
            </h2>
            <EventForm initial={null} />
          </CardContent>
        </Card>
      </Prose>

      <section className="mb-6">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Próximos
        </h2>
        {lecturaFallida ? (
          <LecturaFallida titulo="No hemos podido cargar tus objetivos" />
        ) : future.length === 0 ? (
          <EmptyState
            icon={<Trophy className="size-6" aria-hidden />}
            title="Sin eventos planificados"
            description="Añade tu próxima carrera para enfocar el plan."
          />
        ) : (
          <Deck>
            {/* `display: contents` (la clase `contents` de Tailwind) hace
                desaparecer la CAJA del <ul> sin desaparecer el <ul>: los <li>
                pasan a ser casillas de la rejilla del `<Deck>` —cosa que un
                envoltorio normal impediría, colapsando las N tarjetas en UNA
                sola casilla— y la lista sigue anunciándose como lista de N
                elementos en un lector de pantalla. Sin este truco habría que
                elegir entre la rejilla y la semántica, y ninguna de las dos
                sobra. */}
            <ul className="contents">
              {future.map((e: GoalEvent) => (
                <EventRow
                  key={e.id}
                  event={e}
                  relative={eventCountdownLabel(e.event_date, today)}
                  dateLabel={formatDateLong(e.event_date)}
                />
              ))}
            </ul>
          </Deck>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            Pasados
          </h2>
          <Deck>
            <ul className="contents">
              {past
                .slice()
                .reverse()
                .map((e: GoalEvent) => (
                  <EventRow
                    key={e.id}
                    event={e}
                    relative={eventCountdownLabel(e.event_date, today)}
                    dateLabel={formatDateLong(e.event_date)}
                  />
                ))}
            </ul>
          </Deck>
        </section>
      )}
    </Page>
  );
}
