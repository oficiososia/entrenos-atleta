import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { fetchMyAssignments } from "@/lib/athlete/queries";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { sinNingunaConexion } from "@/lib/integraciones/pasos";
import { ActivityCard } from "@/components/actividades/activity-card";
import { createClient } from "@/lib/supabase/server";
import { getCurrentAthlete } from "@/lib/auth";
import { leerActividades } from "@/lib/actividades/leer";
import { aTarjetaDeActividad } from "@/lib/actividades/cached-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { hrefDia } from "@/components/calendario/agenda-url";
import { leerMiLesion, type MiLesionLeida } from "@/lib/lesiones/mi-lesion-queries";
import { dolorPorSesion, lesionesParaElDolor, pideDolor } from "@/lib/lesiones/dolor-del-atleta";
import { Pantalla } from "@/components/layout/transiciones";
import { FichaDeDescanso, FichaDeSesion } from "@/components/detalle-sesion/ficha-de-sesion";
import { SeccionDeFicha } from "@/components/detalle/piezas";
import { VUELTA_A_HOY, vueltaDesde } from "@/lib/avisos/destinos";
import { origenDeLaFicha, volverAHoy } from "@/lib/detalle-sesion/enlace";
import { entradaElegida, entradasDelDia } from "@/lib/detalle-sesion/ficha";
import { TiempoDeLaSesion } from "@/components/meteo/tiempo-de-la-sesion";
import { rangosDeZonaPorDeporte } from "@/lib/athlete/zones-queries";
import { leerNotasDeLasSesiones } from "@/lib/athlete/nota-del-entrenador-queries";
import type { NotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador";
import { leerElGrupoEseDia, type ElGrupoEseDia } from "@/lib/grupo-social/en-hoy-queries";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";
import { ElGrupoEseDiaVista } from "@/components/hoy/el-grupo-ese-dia";
import { PreguntaDeDolor } from "@/components/lesiones/pregunta-de-dolor";

/**
 * EL DETALLE DE UN DÍA: lo que ve el atleta al abrir una sesión desde Hoy o
 * desde el Calendario. Desde el 23-dic-2026 es la FICHA de la sesión
 * planificada (dirección A · Ficha, `components/detalle-sesion/`): una
 * pantalla empujada, con UNA sesión cada vez. Con varias en el día, un
 * selector arriba (`?sesion=<id>`); una bici seguida de carrera es una sola
 * ficha, el encadenado. Un día sin nada planificado dice «Descanso».
 *
 * Debajo de la sesión va lo que es del día: el tiempo si toca salir, quién
 * del grupo entrenó (solo lo hecho, con su consentimiento) y las actividades
 * sin plan.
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
  searchParams,
}: {
  params: Promise<{ date: string }>;
  searchParams: Promise<{ sesion?: string | string[]; desde?: string | string[] }>;
}) {
  const { date } = await params;
  const { sesion, desde } = await searchParams;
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
  const pendientesDelDia = dayAssignments.filter((a) => a.status === "planned").length;

  const matchedIds = new Set<string>(
    dayAssignments.flatMap((a) => a.actividades_emparejadas.map((m) => m.activity.id)),
  );
  // Las "loose" son las que no están emparejadas con ningún assignment del día.
  const loose = [...lectura.actividades]
    .reverse()
    .map(aTarjetaDeActividad)
    .filter((a) => !matchedIds.has(a.id));

  // Las fichas del día: una por sesión, y el encadenado (bici y carrera
  // seguidas) como una sola. Se enseña la pedida (`?sesion=`) o la primera
  // con algo pendiente (`lib/detalle-sesion/ficha.ts`).
  const entradas = entradasDelDia(dayAssignments);
  const pedida = typeof sesion === "string" ? sesion : null;
  const entrada = entradaElegida(entradas, pedida);
  // La vuelta lleva el nombre del origen y va a él (`vueltaDesde`): «Hoy» (y
  // el día que se miraba allí) con `?desde=hoy`, «Avisos» con `?desde=avisos`;
  // si no, el Calendario.
  const origen = origenDeLaFicha(desde);
  const conocida = vueltaDesde(desde);
  const volver =
    conocida === VUELTA_A_HOY
      ? { href: volverAHoy(date, hoy), texto: conocida.texto }
      : (conocida ?? { href: hrefDia(date), texto: "Calendario" });

  // Lo que es del DÍA y no de la sesión: el tiempo, el grupo y lo hecho sin plan.
  const pie = (
    <>
      {entrada ? (
        <div className="mt-6 empty:hidden">
          <TiempoDeLaSesion fecha={date} sesiones={entrada.sesiones} />
        </div>
      ) : null}
      <div className="mt-6 empty:hidden">
        <ElGrupoEseDiaVista lectura={grupo} dia={date} hoy={hoyDelGrupo} />
      </div>
      {loose.length > 0 && (
        <SeccionDeFicha titulo="Actividades sin plan">
          <ul className="flex flex-col gap-2">
            {loose.map((a) => (
              <li key={a.id}>
                <ActivityCard activity={a} href={`/actividades/${a.id}`} />
              </li>
            ))}
          </ul>
        </SeccionDeFicha>
      )}
    </>
  );

  return (
    <Pantalla entrada="fundido">
      {entrada ? (
        // Con lesión abierta, «Marcar como hecha» pregunta el dolor (12-nov).
        <PreguntaDeDolor lesiones={dolor !== null ? lesionesDelDolor : []} yaApuntado={dolor}>
          <FichaDeSesion
            entrada={entrada}
            entradas={entradas}
            volver={volver}
            pie={pie}
            contexto={{
              fecha: date,
              hoy,
              origen,
              pedida,
              nombre,
              notas,
              rangosDeZona,
              conIntervals: conexion.conIntervals,
              relojAutomatico: conexion.relojAutomatico,
              conEntrenador: Boolean(athlete?.coach_id),
              dolor,
              lesionesDelDolor,
              pendientesDelDia,
            }}
          />
        </PreguntaDeDolor>
      ) : (
        <FichaDeDescanso fecha={date} hoy={hoy} volver={volver} conActividades={loose.length > 0} pie={pie} />
      )}
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Día" };
