import { Suspense } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";

import { fetchMyAssignments } from "@/lib/athlete/queries";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAthletePMC } from "@/lib/strava/metrics-sql";
import { PmcChart } from "@/components/strava/pmc-chart";
import {
  isoOfUtc,
  parseIso,
  todayIso as computeTodayIso,
  weekIsosOf,
} from "@/lib/athlete/agenda";
import { fetchCurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import {
  eventsByDateSet,
  fetchMyGoalEvents,
  nextAEvent,
} from "@/lib/athlete/goal-events";
import { GoalCard } from "@/components/agenda/goal-card";
import { buildHoyView } from "@/components/hoy/view-model";
import { HoyScreen } from "@/components/hoy/hoy-screen";
import { HoySkeleton } from "@/components/hoy/hoy-skeleton";
import { HoyEmpty } from "@/components/hoy/hoy-empty";
import { HoyLoadError } from "@/components/hoy/hoy-load-error";

import styles from "@/components/hoy/hoy.module.css";

/**
 * «Hoy» — la pantalla de inicio del atleta, con el diseño aprobado por el
 * entrenador (promovido desde `app/preview-diseno/full`).
 *
 * Es una PROMOCIÓN, no una reescritura: `buildHoyView()` ya recibía justo lo
 * que produce la app real, así que lo único que cambia respecto al banco de
 * pruebas es de dónde vienen los datos —`fetchMyAssignments`,
 * `fetchCurrentMicrocycleTarget`, `requireAthlete`— y ni una fórmula.
 *
 * Los cuatro estados que el diseño no dibuja, y que un atleta se encuentra el
 * primer día, se resuelven aquí:
 *
 *   cargando   → `<Suspense fallback={<HoySkeleton/>}>`, con la silueta de
 *                ESTA pantalla (ver `hoy-skeleton.tsx`).
 *   sin plan   → `HoyEmpty`, que distingue «no tienes nada» de «tu plan
 *                arranca el día X» — la distinción que costó 179cc00/7fc3d7f.
 *   descanso   → `RestDay` dentro de `HoyScreen`: el día vacío se DICE, no se
 *                deja en blanco.
 *   error      → `HoyLoadError`, con borde rojo y botón de reintento. No se
 *                parece en nada al vacío, que es exactamente el punto.
 *
 * El filtro de día sigue viviendo en `?day=YYYY-MM-DD`, como antes: navegable,
 * compartible y sin JS.
 */

export default async function HoyPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawDay = Array.isArray(params.day) ? params.day[0] : params.day;
  const filterDate =
    rawDay && /^\d{4}-\d{2}-\d{2}$/.test(rawDay) ? rawDay : null;

  return (
    <Suspense fallback={<HoySkeleton />}>
      <HoyContent filterDate={filterDate} />
    </Suspense>
  );
}

async function HoyContent({ filterDate }: { filterDate: string | null }) {
  // FUERA del try: `requireAthlete` redirige (a /login o /sin-vincular) y un
  // redirect de Next viaja como excepción. Atraparlo aquí convertiría "tu
  // sesión ha caducado" en "no hemos podido cargar tus entrenos".
  const athlete = await requireAthlete();

  const todayIso = computeTodayIso();
  const weekIsos = weekIsosOf(todayIso);

  let loaded: Loaded;
  try {
    loaded = await loadHoy(athlete.id, weekIsos);
  } catch (e) {
    // `unstable_rethrow` deja pasar redirect/notFound y cualquier señal interna
    // de Next; solo se queda con los fallos de verdad.
    unstable_rethrow(e);
    console.error("[HoyPage] carga fallida", e);
    return (
      <div className={styles.body}>
        <PageHead phaseLabel={null} />
        <HoyLoadError
          detail={e instanceof Error ? e.message : undefined}
        />
      </div>
    );
  }

  const { assignments, previousWeek, micro, goalEvents } = loaded;

  // Un `?day=` fuera de la semana en curso no tiene celda en la tira: se
  // ignora y manda hoy. Para mirar un día cualquiera está /calendario/dia/…
  const weekSet = new Set(weekIsos);
  const focusIso =
    filterDate && weekSet.has(filterDate) ? filterDate : todayIso;

  const view = buildHoyView({
    assignments,
    previousWeek,
    micro,
    todayIso,
    focusIso,
    eventsByDate: eventsByDateSet(goalEvents),
  });

  const nextA = nextAEvent(goalEvents, todayIso);
  const pmc = (
    <Suspense fallback={<MiniPmcSkeleton />}>
      <MiniPmcSection athleteId={athlete.id} />
    </Suspense>
  );

  return (
    <div className={styles.body}>
      <PageHead phaseLabel={view.phaseLabel ?? view.weekRange} />

      {nextA && <GoalCard nextA={nextA} todayIso={todayIso} />}

      {assignments.length === 0 ? (
        <>
          <HoyEmpty todayIso={todayIso} />
          {pmc}
        </>
      ) : (
        <HoyScreen view={view}>{pmc}</HoyScreen>
      )}
    </div>
  );
}

/**
 * Kicker + título. En el banco de pruebas iban en la cabecera del shell; en la
 * app esa cabecera es del layout (logo + avatar → /ajustes), así que el par
 * pasa a encabezar la PÁGINA. El kicker dice la fase del mesociclo cuando el
 * coach la ha puesto, y el rango de la semana cuando no.
 */
function PageHead({ phaseLabel }: { phaseLabel: string | null }) {
  return (
    <header className={styles.pageHead}>
      {phaseLabel && <span className={styles.kicker}>{phaseLabel}</span>}
      <h1 className={styles.h1}>Mis entrenos</h1>
    </header>
  );
}

/* ─────────────────────────────────────────────────────────────────  Datos */

interface Loaded {
  assignments: Awaited<ReturnType<typeof fetchMyAssignments>>;
  previousWeek: Awaited<ReturnType<typeof fetchMyAssignments>>;
  micro: Awaited<ReturnType<typeof fetchCurrentMicrocycleTarget>>;
  goalEvents: Awaited<ReturnType<typeof fetchMyGoalEvents>>;
}

/**
 * Una sola ventana de consulta para las DOS semanas.
 *
 * La pantalla anterior pedía ±7 días desde hoy y con eso calculaba también el
 * resumen de la semana pasada. Si hoy es miércoles, la semana pasada va de
 * hace 9 días a hace 3, así que el lunes y el martes anteriores caían fuera de
 * la ventana y las flechas de tendencia comparaban contra una semana
 * incompleta. Aquí la ventana es exactamente lunes-de-la-semana-pasada →
 * domingo-de-esta, que es lo que se pinta. No cambia ningún cálculo: cambia el
 * rango de datos que se le da a `weeklySummary`, que antes no los tenía.
 */
async function loadHoy(athleteId: string, weekIsos: string[]): Promise<Loaded> {
  const prevMonday = parseIso(weekIsos[0]);
  prevMonday.setUTCDate(prevMonday.getUTCDate() - 7);
  const prevWeekIsos = weekIsosOf(isoOfUtc(prevMonday));

  const supabase = await createClient();
  const [all, micro, goalEvents] = await Promise.all([
    fetchMyAssignments({ from: prevWeekIsos[0], to: weekIsos[6] }),
    fetchCurrentMicrocycleTarget(supabase, athleteId, weekIsos[0]),
    fetchMyGoalEvents(supabase, athleteId),
  ]);

  // SONDA. `fetchMyAssignments` se traga su propio error y devuelve `[]`
  // (lib/athlete/queries.ts: `if (assignmentsRes.error) … return []`), así que
  // desde aquí un fallo de base de datos y un atleta sin plan son literalmente
  // el mismo valor. Eso es lo que hacía que un error se disfrazara del peor
  // mensaje posible: «tu coach no te ha asignado nada».
  //
  // No se toca esa función —no es de este cambio arreglarla— pero sí se
  // comprueba, SOLO cuando no ha vuelto nada, que la base de datos contesta.
  // Si no contesta, esto lanza y la página pinta el estado de error en vez del
  // vacío. Una consulta `head` extra en el único caso en que hace falta.
  if (all.length === 0) {
    const probe = await supabase
      .from("workout_assignments")
      .select("id", { count: "exact", head: true });
    if (probe.error) {
      throw new Error(
        `No se ha podido consultar tus entrenos: ${probe.error.message}`,
      );
    }
  }

  const weekSet = new Set(weekIsos);
  const prevSet = new Set(prevWeekIsos);

  return {
    assignments: all.filter((a) => weekSet.has(a.scheduled_date)),
    previousWeek: all.filter((a) => prevSet.has(a.scheduled_date)),
    micro,
    goalEvents,
  };
}

/* ───────────────────────────────────────────────────────────────  Mini PMC */

/**
 * Carga de 28 días. El diseño nuevo no le dio sitio —la tendrá la pestaña
 * «Analítica»— pero es dato real y funciona, así que se queda al final de la
 * pantalla en lugar de desaparecer sin que nadie lo decida. Va en su propio
 * <Suspense> porque es otra consulta: que tarde no debe frenar la agenda.
 */
async function MiniPmcSection({ athleteId }: { athleteId: string }) {
  const supabase = await createClient();
  const pmcPoints = await getAthletePMC(supabase, athleteId, 28);
  if (pmcPoints.length === 0) return null;

  return (
    <section className={styles.pmcCard} aria-label="Carga de 28 días">
      <div className={styles.pmcHead}>
        <h2 className={styles.pmcTitle}>Carga · 28 días</h2>
        <Link href="/strava" className={styles.pmcLink}>
          Ver PMC completa →
        </Link>
      </div>
      <PmcChart points={pmcPoints} variant="mini" />
    </section>
  );
}

function MiniPmcSkeleton() {
  return (
    <section className={styles.pmcCard} aria-hidden>
      <div className={styles.pmcHead}>
        <span className={styles.pmcTitle}>Carga · 28 días</span>
      </div>
      <div style={{ height: 96 }} />
    </section>
  );
}
