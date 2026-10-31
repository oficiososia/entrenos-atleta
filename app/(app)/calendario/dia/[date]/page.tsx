import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX2 } from "lucide-react";

import { fetchMyAssignments } from "@/lib/athlete/queries";
import { AssignmentCard } from "@/components/assignment-card";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { sinNingunaConexion } from "@/lib/integraciones/pasos";
import { ActivityCard } from "@/components/actividades/activity-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Deck, Page } from "@/components/layout/layouts";
import { createClient } from "@/lib/supabase/server";
import { currentAthleteIdOrNull } from "@/lib/auth";
import { leerActividades } from "@/lib/actividades/leer";
import { aTarjetaDeActividad } from "@/lib/actividades/cached-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { hrefSemana, tituloDelDia } from "@/lib/athlete/vista-del-calendario";
import { leerMiLesion, type MiLesionLeida } from "@/lib/lesiones/mi-lesion-queries";
import { dolorPorSesion, lesionesParaElDolor, pideDolor } from "@/lib/lesiones/dolor-del-atleta";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { TiempoDeLaSesion } from "@/components/meteo/tiempo-de-la-sesion";

/**
 * ── EL DÍA, EN EL EJE DE ANCHOS ───────────────────────────────────────────
 * Esta era la ÚNICA página del núcleo que la auditoría dio por buena: ya se
 * centraba y ya se acotaba, con un `mx-auto w-full max-w-3xl px-4 py-6`
 * escrito a mano. El cambio aquí no es de composición sino de procedencia —
 * ese ancho pasa a salir de `<Page>`, que es la misma primitiva que usan las
 * otras trece rutas y el esqueleto de carga. Escribir el número dos veces es
 * lo que produjo el salto de 96px entre el esqueleto global y las cinco
 * páginas que cubre; aquí no se repite.
 *
 * Pero unificar el envoltorio tiene una consecuencia que hay que atender y no
 * dejar pasar: `max-w-3xl` son 768px y `<Page>` da 1136px de contenido útil a
 * 1440 de ventana. Dejar la lista de entrenos como estaba —`flex flex-col`—
 * habría convertido una página sana en un caso de la «enfermedad A»: tarjetas
 * de 1136px con el título pegado al borde izquierdo y la duración a un palmo
 * largo de distancia. Por eso los entrenos del día pasan a `<Deck>`: son
 * tarjetas IGUALES, que es literalmente para lo que existe la baraja, y a
 * 390px el resultado es el MISMO píxel (una columna, hueco de 12px, que es
 * exactamente el `gap-3` que tenían).
 *
 * Las actividades sin emparejar se quedan como estaban, en su `flex
 * flex-col gap-2`, y la asimetría es deliberada: son una nota al pie —lo que
 * el atleta hizo y no casó con nada prescrito—, van con un ritmo más apretado
 * (8px, no 12) que la línea base de móvil fija, y una nota al pie no necesita
 * tres columnas. Meterlas en `<Deck>` habría movido el móvil 4px por hueco
 * para ganar una rejilla que nadie ha pedido.
 */

export default async function DayPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  const hoy = todayIso();

  const supabase = await createClient();
  const athleteId = await currentAthleteIdOrNull();

  // Solo las asignaciones de este día (no el mes entero) y las ACTIVIDADES del
  // día, de cualquier fuente (intervals.icu o TrainingPeaks), ya fundidas.
  const [dayAssignments, lectura, lesion, conIntervals] = await Promise.all([
    fetchMyAssignments({ from: date, to: date }),
    athleteId
      ? leerActividades(supabase, {
          athleteIds: [athleteId],
          desde: date,
          hasta: date,
        })
      : Promise.resolve({ ok: true as const, actividades: [] }),
    // Con lesión abierta, el feedback pide el dolor. Si la lectura falla, aquí
    // solo se pierde ese campo (la tarjeta «Tu lesión», que lo dice, está en inicio).
    athleteId
      ? leerMiLesion(supabase, athleteId, hoy).catch((e: unknown): MiLesionLeida => {
          console.error("[calendario.dia] lesión", e);
          return { estado: "error", error: String(e) };
        })
      : Promise.resolve<MiLesionLeida>({ estado: "sin-migracion" }),
    // ¿Tiene intervals.icu? Solo decide el «Cómo grabarlo» de lo marcado sin datos.
    leerIntegraciones()
      .then((r) => !sinNingunaConexion(r.entrada))
      .catch((e: unknown) => {
        console.error("[calendario.dia] integraciones", e);
        return false;
      }),
  ]);
  const dolor = lesion.estado === "ok" && pideDolor(lesion.tarjetas) ? dolorPorSesion(lesion.reportes) : null;
  const lesionesDelDolor = lesion.estado === "ok" ? lesionesParaElDolor(lesion.tarjetas) : [];

  // Un fallo aquí dejaría el día sin sus actividades sueltas y parecería que
  // no se hizo nada: mejor la pantalla de error de (app), que deja reintentar.
  if (!lectura.ok) {
    console.error("[calendario.dia] actividades", lectura.error);
    throw new Error("No hemos podido cargar las actividades de este día.");
  }

  // «Marcar hecho» de hoy (`lib/athlete/marcar-hecho.ts`): siendo hoy, el
  // pendiente es el principal; si es el ÚNICO pendiente, además fijo abajo.
  const esHoy = date === hoy;
  const pendientesDelDia = dayAssignments.filter((a) => a.status === "planned").length;

  const matchedIds = new Set<string>(
    dayAssignments.flatMap((a) => a.actividades_emparejadas.map((m) => m.activity.id)),
  );
  // Las "loose" son las que no están emparejadas con ningún assignment del día.
  const loose = [...lectura.actividades]
    .reverse()
    .map(aTarjetaDeActividad)
    .filter((a) => !matchedIds.has(a.id));

  return (
    <Pantalla>
      <Page>
        {/* «‹ Calendario», como las demás subpantallas («‹ Ajustes»): vuelve a
            la semana de este día. */}
        <Link
          href={hrefSemana(date)}
          transitionTypes={VOLVER}
          className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radius-md)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg-muted)] pulsable hover:text-[color:var(--color-fg)]"
        >
          <Icon name="atras" className="size-5" aria-hidden />
          Calendario
        </Link>
        <h1 className="mb-5 text-[length:var(--fs-8)] leading-tight font-bold tracking-[-0.025em] text-[color:var(--color-fg)]">
          {tituloDelDia(date, hoy)}
        </h1>

        {dayAssignments.length === 0 && loose.length === 0 ? (
          <EmptyState
            icon={<CalendarX2 className="size-6" aria-hidden />}
            title="No hay entrenos ni actividades este día"
          />
        ) : (
          <div className="flex flex-col gap-6">
            {dayAssignments.length > 0 && (
              <section>
                {/* El título del día ya lo dice: el rótulo, solo para el lector de pantalla. */}
                <h2 className="sr-only">Entrenos del día</h2>
                {/* `display: contents` (la clase `contents`) hace desaparecer la
                    CAJA del <ul> sin desaparecer el <ul>: los <li> pasan a ser
                    casillas de la rejilla del `<Deck>` —cosa que un envoltorio
                    normal impediría, colapsando las N tarjetas en UNA sola
                    casilla— y la lista sigue anunciándose como lista de N
                    elementos en un lector de pantalla. Mismo truco que en
                    /objetivos, y por el mismo motivo. */}
                <Deck>
                  <ul className="contents">
                    {dayAssignments.map((a) => (
                      <li key={a.id}>
                        <AssignmentCard
                          a={a}
                          dolor={dolor ? (dolor[a.id] ?? null) : undefined}
                          lesionesDelDolor={lesionesDelDolor}
                          conIntervals={conIntervals}
                          // Al reloj solo lo que está por venir: un día pasado no se entrena.
                          alReloj={date >= hoy}
                          esHoy={esHoy}
                          pendientesDelDia={pendientesDelDia}
                        />
                      </li>
                    ))}
                  </ul>
                </Deck>
              </section>
            )}

            {/* El tiempo del día, si tiene algo por hacer al aire libre; nada si
                no (components/meteo/tiempo-de-la-sesion.tsx). */}
            <TiempoDeLaSesion fecha={date} sesiones={dayAssignments} />

            {loose.length > 0 && (
              <section>
                <h2 className="mb-2 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">
                  Actividades sin plan
                </h2>
                <ul className="flex flex-col gap-2">
                  {loose.map((a) => (
                    <li key={a.id}>
                      <ActivityCard
                        activity={a}
                        href={`/actividades/${a.id}`}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </Page>
    </Pantalla>
  );
}
