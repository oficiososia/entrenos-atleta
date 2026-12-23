import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX2 } from "lucide-react";

import { fetchMyAssignments } from "@/lib/athlete/queries";
import { AcordeonDelDia } from "@/components/agenda/acordeon-del-dia";
import { AssignmentCard } from "@/components/assignment-card";
import { PrevisualizacionDeSesion, PrevisualizacionDeTransicion } from "@/components/previsualizacion/previsualizacion";
import { BotonDondeHacerlo } from "@/components/donde-hacerlo/donde-hacerlo";
import { tramosDeTransicion } from "@/lib/previsualizacion/previsualizacion";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { sinNingunaConexion } from "@/lib/integraciones/pasos";
import { ActivityCard } from "@/components/actividades/activity-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Page } from "@/components/layout/layouts";
import { createClient } from "@/lib/supabase/server";
import { getCurrentAthlete } from "@/lib/auth";
import { leerActividades } from "@/lib/actividades/leer";
import { aTarjetaDeActividad } from "@/lib/actividades/cached-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { tituloDelDia } from "@/lib/athlete/vista-del-calendario";
import { hrefDia } from "@/components/calendario/agenda-url";
import { leerMiLesion, type MiLesionLeida } from "@/lib/lesiones/mi-lesion-queries";
import { dolorPorSesion, lesionesParaElDolor, pideDolor } from "@/lib/lesiones/dolor-del-atleta";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { TiempoDeLaSesion } from "@/components/meteo/tiempo-de-la-sesion";
import { Cielo } from "@/components/layout/cielo";
import { rangosDeZonaPorDeporte } from "@/lib/athlete/zones-queries";
import { leerNotasDeLasSesiones } from "@/lib/athlete/nota-del-entrenador-queries";
import type { NotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador";
import { leerElGrupoEseDia, type ElGrupoEseDia } from "@/lib/grupo-social/en-hoy-queries";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";
import { ElGrupoEseDiaVista } from "@/components/hoy/el-grupo-ese-dia";
import { PreguntaDeDolor } from "@/components/lesiones/pregunta-de-dolor";

/**
 * EL DETALLE DE UN DÍA — lo que ve el atleta al abrir una sesión desde Hoy o
 * desde el Calendario. Con la dirección «Amanecer» (2-nov-2026, fase 3 de
 * `docs/marca/AMANECER.md`): el cielo arriba
 * (`<Cielo>`, el de todas las pantallas), la fecha
 * en grande sobre él y, por cada sesión, su pila de tarjetas de vidrio
 * (`components/assignment-card.tsx`): el héroe con las cifras y el perfil, la
 * nota del entrenador si escribió algo de ESA sesión, los pasos, «¿Cómo te ha
 * ido?» y «Hecho» en oro.
 *
 * Debajo, «El grupo hoy»: quién del grupo ha entrenado ese día
 * (`components/hoy/el-grupo-ese-dia.tsx`; solo lo hecho, con su
 * consentimiento).
 *
 * El ancho lo pone `<Page>`, como en las demás rutas. Las sesiones van una
 * debajo de otra (cada una ya es una columna de tarjetas; en el iPad en
 * horizontal, dos), y las actividades sin emparejar siguen como nota al pie.
 */

/** ¿Existe ese día en el calendario? `2026-02-29`, `2026-13-01` o `0000-01-01` no: a la base no deben llegar (MAS-02). */
function esFechaReal(iso: string): boolean {
  const [a, m, d] = iso.split("-").map(Number);
  if (a < 1900 || a > 2100) return false;
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

export default async function DayPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !esFechaReal(date)) notFound();
  const hoy = todayIso();

  const supabase = await createClient();
  // Nunca lanza: sin atleta, las consultas van sin filtro (las protege RLS).
  const athlete = await getCurrentAthlete().catch(() => null);
  const athleteId = athlete?.id ?? null;

  // Solo las asignaciones de este día (no el mes entero) y las ACTIVIDADES del
  // día, de cualquier fuente (intervals.icu o TrainingPeaks), ya fundidas.
  const hoyDelGrupo = hoyEnMadrid();
  // Cada zona en su ritmo/vatios (N-06). Un fallo solo quita los rangos. Sale
  // a la vez que el resto (14-nov-2026, carga): no depende de nada de abajo.
  const rangosDeZonaP = athlete
    ? rangosDeZonaPorDeporte(supabase, athlete.id, athlete.body_weight_kg ?? null).catch(() => ({}))
    : Promise.resolve({});
  const [dayAssignments, lectura, lesion, conexion, grupo] = await Promise.all([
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
    // ¿Tiene intervals.icu, y le llega algo solo? Decide el «Cómo grabarlo» de
    // lo marcado sin datos y, con el interruptor del reloj automático
    // (lib/intervals-icu/reloj-automatico.ts), «Enviar al reloj».
    leerIntegraciones()
      .then((r) => ({ conIntervals: r.reloj.automatico && !sinNingunaConexion(r.entrada), relojAutomatico: r.reloj.automatico }))
      .catch((e: unknown) => {
        console.error("[calendario.dia] integraciones", e);
        return { conIntervals: false, relojAutomatico: false };
      }),
    // Quién del grupo entrenó ese día. Nunca tumba la pantalla: un fallo se dice en su sitio.
    athleteId
      ? leerElGrupoEseDia(supabase, date, hoyDelGrupo).catch((e: unknown): ElGrupoEseDia => {
          console.error("[calendario.dia] grupo", e);
          return { estado: "fallo" };
        })
      : Promise.resolve<ElGrupoEseDia>({ estado: "nada" }),
  ]);
  // Lo que escribió su entrenador sobre cada sesión (solo lo anclado a ella).
  const [rangosDeZona, notas] = await Promise.all([
    rangosDeZonaP,
    athlete
      ? leerNotasDeLasSesiones(athlete.id, athlete.coach_id, dayAssignments.map((a) => a.id))
      : Promise.resolve(new Map<string, NotaDelEntrenador>()),
  ]);
  const nombre = athlete?.first_name?.trim() || null;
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
    <Pantalla entrada="escalonada">
      <Cielo>
        <Page>
          {/* «‹ Calendario», como las demás subpantallas («‹ Ajustes»): vuelve a
              la semana de este día. Sobre el cielo, en su tinta. */}
          {/* La cabecera de marca (barrido del 21-dic): la misma vuelta y el
              mismo titular, ahora sobre el degradado de la marca. */}
          <header className="cabecera-marca mb-5 px-[18px] pt-5 pb-[18px]">
            <Link
              href={hrefDia(date)}
              transitionTypes={VOLVER}
              className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radius-md)] pr-3 pl-1 text-[length:var(--fs-4)] font-bold text-[color:var(--cielo-tx)] opacity-85 pulsable"
            >
              <Icon name="atras" className="size-5" aria-hidden />
              Calendario
            </Link>
            <h1 className="font-[family-name:var(--font-titulos)] text-[length:var(--fs-display)] leading-[1.02] font-extrabold tracking-[-0.02em] text-[color:var(--cielo-tx)] sm:text-[length:var(--fs-display-xl)]">
              {tituloDelDia(date, hoy)}
            </h1>
          </header>

          {dayAssignments.length === 0 && loose.length === 0 ? (
            <EmptyState
              icon={<CalendarX2 className="size-6" aria-hidden />}
              title="No hay entrenos ni actividades este día"
            />
          ) : (
            <div className="flex flex-col gap-8">
              {dayAssignments.length > 0 && (
                <section className="flex flex-col gap-8">
                  {/* El título del día ya lo dice: el rótulo, solo para el lector de pantalla. */}
                  <h2 className="sr-only">Entrenos del día</h2>
                  {/* Bici seguida de carrera: el encadenado del día, en tramos. */}
                  {tramosDeTransicion(dayAssignments) ? (
                    <div className="vidrio relleno-tarjeta">
                      <PrevisualizacionDeTransicion sesiones={dayAssignments} />
                    </div>
                  ) : null}
                  {/* Con lesión abierta, «Marcar hecho» pregunta el dolor (12-nov). */}
                  <PreguntaDeDolor lesiones={dolor !== null ? lesionesDelDolor : []} yaApuntado={dolor}>
                  <AcordeonDelDia
                    ids={dayAssignments.map((a) => a.id)}
                    inicial={(dayAssignments.find((a) => a.status === "planned") ?? dayAssignments[0])?.id ?? null}
                  >
                  {dayAssignments.map((a) => (
                    <AssignmentCard
                      key={a.id}
                      a={a}
                      nota={notas.get(a.id) ?? null}
                      nombre={nombre}
                      dolor={dolor ? (dolor[a.id] ?? null) : undefined}
                      lesionesDelDolor={lesionesDelDolor}
                      conIntervals={conexion.conIntervals}
                      // Al reloj solo lo que está por venir: un día pasado no se
                      // entrena. Sin reloj automático, nada: ya está «Descargar
                      // para mi reloj» al lado.
                      alReloj={conexion.relojAutomatico && date >= hoy}
                      esHoy={esHoy}
                      // «¿Cómo te ha ido?» no se pregunta antes de que llegue el día.
                      pideFeedback={a.status !== "planned" || date <= hoy}
                      pendientesDelDia={pendientesDelDia}
                      rangosDeZona={rangosDeZona}
                      // Sin actividad, su .FIT a mano (21-dic): solo hoy y antes.
                      subirActividad={date <= hoy}
                      // Cómo es la sesión según su disciplina, bajo la cabecera. Sin
                      // su «Empezar»: la fuerza guiada ya tiene el suyo en los pasos.
                      // En `resumen`: los ejercicios y las series van solo en los pasos.
                      previsualizacion={
                        <>
                          <PrevisualizacionDeSesion sesion={a} resumen enlaceFuerza={false} />
                          {/* Series en la calle: el sitio y la ruta (`components/donde-hacerlo/`). */}
                          <BotonDondeHacerlo sesion={a} />
                        </>
                      }
                    />
                  ))}
                  </AcordeonDelDia>
                  </PreguntaDeDolor>
                </section>
              )}

              {/* El tiempo del día, si tiene algo por hacer al aire libre; nada si
                  no (components/meteo/tiempo-de-la-sesion.tsx). */}
              <TiempoDeLaSesion fecha={date} sesiones={dayAssignments} />

              <ElGrupoEseDiaVista lectura={grupo} dia={date} hoy={hoyDelGrupo} />

              {loose.length > 0 && (
                <section>
                  <h2 className="mb-2 text-[length:var(--fs-2)] font-extrabold tracking-[0.08em] text-[color:var(--color-fg-muted)] uppercase">
                    Actividades sin plan
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {loose.map((a) => (
                      <li key={a.id}>
                        <ActivityCard activity={a} href={`/actividades/${a.id}`} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </Page>
      </Cielo>
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Día" };
