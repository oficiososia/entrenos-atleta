import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Download, TrendingUp } from "lucide-react";
import { unstable_rethrow } from "next/navigation";

import {
  fetchMyAssignments,
  fetchMyAssignmentsOrThrow,
} from "@/lib/athlete/queries";
import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hayQuePedirleDiasYHoras, leerPertenenciaAGrupo } from "@/lib/athlete/dias-horas-del-grupo";
import { getAthletePMC } from "@/lib/actividades/metrics-sql";
import { PmcChart } from "@/components/actividades/pmc-chart";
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
} from "@/lib/athlete/goal-events";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { exigenciaPrincipal, type Exigencia } from "@/lib/rutas/exigencia";
import { Page } from "@/components/layout/layouts";
import { CabeceraDeHoy } from "@/components/hoy/cabecera-de-hoy";
import { NotaDelEntrenadorVista } from "@/components/hoy/nota-del-entrenador";
import { leerNotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador-queries";
import type { AvisoId } from "@/components/hoy/avisos";
import { DescargarApp } from "@/components/pwa/descargar-app";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { sinNingunaConexion } from "@/lib/integraciones/pasos";
import { BannerDondeEntrenar } from "@/components/hoy/banner-donde-entrenar";
import { buildHoyView, fechaLarga } from "@/components/hoy/view-model";
import { HoyScreen } from "@/components/hoy/hoy-screen";
import { AccesoConHoja, Accesos, CLASE_ACCESO_ANCHO, ContenidoDeAcceso } from "@/components/hoy/accesos";
import { Icon } from "@/components/ui/icon";
import type { NotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador";
import { HoySkeleton } from "@/components/hoy/hoy-skeleton";
import { HoyEmpty } from "@/components/hoy/hoy-empty";
import { HoyLoadError } from "@/components/hoy/hoy-load-error";
import { TraerAlAbrir } from "@/components/hoy/traer-al-abrir";
import { TuLesion } from "@/components/lesiones/tu-lesion";
import { leerMiLesion, type MiLesionLeida } from "@/lib/lesiones/mi-lesion-queries";
import { dolorPorSesion, lesionesParaElDolor, pideDolor } from "@/lib/lesiones/dolor-del-atleta";
import { sesionesParaLaMananaSiguiente } from "@/lib/lesiones/para-el-atleta";

import styles from "@/components/hoy/hoy.module.css";

/**
 * «Hoy» — la pantalla de inicio del atleta, con el diseño aprobado por el
 * entrenador (promovido desde `app/preview-diseno/full`).
 *
 * Es una PROMOCIÓN, no una reescritura: `buildHoyView()` ya recibía justo lo
 * que produce la app real, así que lo único que cambia respecto al banco de
 * pruebas es de dónde vienen los datos —`loadAssignmentsWindow`,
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
    <>
      {/* Lo entrenado desde el cron, al abrir: si llega, «Hoy» se refresca solo. */}
      <TraerAlAbrir />
      <Suspense fallback={<HoySkeleton />}>
        <HoyContent filterDate={filterDate} />
      </Suspense>
    </>
  );
}

async function HoyContent({ filterDate }: { filterDate: string | null }) {
  // FUERA del try: `requireAthlete` redirige (a /login o /sin-vincular) y un
  // redirect de Next viaja como excepción. Atraparlo aquí convertiría "tu
  // sesión ha caducado" en "no hemos podido cargar tus entrenos".
  const athlete = await requireAthlete();

  const todayIso = computeTodayIso();
  const weekIsos = weekIsosOf(todayIso);
  // En paralelo con la carga del día. Si falla, no hay aviso: no se le insiste
  // a nadie por un fallo de lectura.
  const integraciones = leerIntegraciones().catch((e: unknown) => {
    unstable_rethrow(e);
    console.error("[HoyPage] integraciones", e);
    return null;
  });

  let loaded: Loaded;
  try {
    loaded = await loadHoy(athlete.id, weekIsos, todayIso);
  } catch (e) {
    // `unstable_rethrow` deja pasar redirect/notFound y cualquier señal interna
    // de Next; solo se queda con los fallos de verdad.
    unstable_rethrow(e);
    console.error("[HoyPage] carga fallida", e);
    return (
      <Page className={styles.body}>
        <CabeceraDeHoy pendientes={[]} fecha={fechaLarga(todayIso)} saludo={saludoDe(athlete)} />
        <HoyLoadError
          detail={e instanceof Error ? e.message : undefined}
        />
      </Page>
    );
  }

  const { assignments, previousWeek, micro, goalEvents, lesion } = loaded;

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
    conIntervals: await conIntervals(integraciones),
  });

  // La nota del entrenador: su último mensaje (prefiere el de la sesión en
  // foco). En paralelo con lo que queda por esperar; si falla, no hay nota.
  const nota = leerNotaDelEntrenador(athlete.id, athlete.coach_id, view.hero?.id ?? null);

  // Los accesos que salen del servidor (la rejilla bajo la sesión, ver
  // components/hoy/accesos.tsx). Hasta el 28-oct cada uno era una tarjeta
  // apilada y «Hoy» había que bajarla para verlo todo.
  const accesos = {
    lesion: (
      <AccesoLesion
        lectura={lesion}
        mananas={mananasDeAyer(lesion, [...previousWeek, ...assignments], todayIso)}
      />
    ),
    carga: (
      <Suspense fallback={<span className={styles.acceso} aria-hidden />}>
        <MiniPmcSection athleteId={athlete.id} />
      </Suspense>
    ),
    nota: <AccesoNota nota={await nota} />,
    descargar: (
      <DescargarApp
        variante="acceso"
        className={styles.acceso}
        contenido={<ContenidoDeAcceso icono={<Download />} etiqueta="Descargar app" detalle="A tu pantalla de inicio" />}
      />
    ),
  };

  return (
    // `<Page>` es la primitiva que envuelve las catorce rutas: aporta el tope
    // de 1440px, el centrado y el relleno lateral que crece con la pantalla.
    // `styles.body` viaja como `className` porque lo que sigue siendo de
    // «Hoy» —la columna y su aire de 14px— no es asunto de la primitiva. El
    // porqué del relleno, en la cabecera de `.body` en hoy.module.css.
    <Page className={styles.body}>
      {/* Marca y campana, fecha y saludo. Lo PENDIENTE (disponibilidad,
          reloj) sale de uno en uno en una ventana al entrar y está siempre
          tras la campana. Ver components/hoy/avisos.ts. */}
      <CabeceraDeHoy
        fecha={view.phaseLabel ? `${view.fechaLarga} · ${view.phaseLabel}` : view.fechaLarga}
        saludo={saludoDe(athlete)}
        pendientes={avisosPendientes(
          await faltanHorasObjetivo(athlete),
          await mostrarAvisoIntegraciones(integraciones),
        )}
      />

      {assignments.length === 0 ? (
        <>
          <HoyEmpty todayIso={todayIso} />
          <Accesos>
            {accesos.lesion}
            {accesos.carga}
            {accesos.nota}
            {accesos.descargar}
          </Accesos>
        </>
      ) : (
        <HoyScreen
          view={view}
          accesos={{ ...accesos, dondeEntrenar: await bannerDondeEntrenar(athlete.id, view, assignments) }}
          dolor={lesion.estado === "ok" && pideDolor(lesion.tarjetas) ? dolorPorSesion(lesion.reportes) : null}
          lesionesDelDolor={lesion.estado === "ok" ? lesionesParaElDolor(lesion.tarjetas) : []}
        />
      )}
    </Page>
  );
}

/**
 * «Tu lesión» como acceso. Lo que su entrenador le dice que no puede hacer hoy
 * va en el propio botón (la zona y la primera restricción), para que no quede
 * escondido tras un toque: la hoja tiene la tarjeta entera y la pregunta de la
 * mañana siguiente, que pone el punto ámbar mientras está sin contestar. Si la
 * lectura falla, también se dice (no se hace pasar por «no tienes lesión»).
 */
function AccesoLesion({
  lectura,
  mananas,
}: {
  lectura: MiLesionLeida;
  mananas: readonly { id: string; titulo: string }[];
}) {
  if (lectura.estado === "sin-migracion") return null;
  if (lectura.estado === "ok" && lectura.tarjetas.length === 0) return null;
  const t = lectura.estado === "ok" ? lectura.tarjetas[0] : null;
  const restriccion = t ? (t.noPuedes[0] ?? t.mejorEvita[0] ?? t.etapa ?? null) : null;
  return (
    <AccesoConHoja
      titulo="Tu lesión"
      className={CLASE_ACCESO_ANCHO}
      icono={<Icon name="pulso" />}
      etiqueta={lectura.estado === "ok" && lectura.tarjetas.length > 1 ? "Tus lesiones" : "Tu lesión"}
      detalle={t ? [t.zona, restriccion].filter(Boolean).join(" · ") : "No se ha podido leer"}
      aviso={mananas.length > 0}
    >
      <TuLesion lectura={lectura} mananas={mananas} />
    </AccesoConHoja>
  );
}

/** «Nota del entrenador» como acceso: su nombre y cuándo; la nota entera, en la hoja. */
function AccesoNota({ nota }: { nota: NotaDelEntrenador | null }) {
  if (!nota) return null;
  return (
    <AccesoConHoja
      titulo="Nota de tu entrenador"
      icono={<Icon name="coach" />}
      etiqueta={nota.nombre || "Tu entrenador"}
      detalle={`Nota · ${nota.cuando}`}
    >
      <NotaDelEntrenadorVista nota={nota} />
    </AccesoConHoja>
  );
}

/** ¿Tiene intervals.icu conectado? (para el «Cómo grabarlo» de lo marcado sin datos). */
async function conIntervals(
  p: Promise<Awaited<ReturnType<typeof leerIntegraciones>> | null>,
): Promise<boolean> {
  const r = await p;
  return r ? !sinNingunaConexion(r.entrada) : false;
}

function avisosPendientes(faltanHoras: boolean, sinReloj: boolean): AvisoId[] {
  const out: AvisoId[] = [];
  if (faltanHoras) out.push("disponibilidad");
  if (sinReloj) out.push("reloj");
  return out;
}

async function mostrarAvisoIntegraciones(
  p: Promise<Awaited<ReturnType<typeof leerIntegraciones>> | null>,
): Promise<boolean> {
  const r = await p;
  return r ? sinNingunaConexion(r.entrada) : false;
}

/**
 * `weekly_hours_target` es el input número uno del reparto de horas: sin él, el
 * sembrador asume 7 h/semana de principiante y TODO el plan cuelga de una cifra
 * inventada. Por eso es lo único que dispara el aviso. Pero si está en un
 * GRUPO, sus días y horas los marca el grupo y no se le piden
 * (`lib/athlete/dias-horas-del-grupo.ts`).
 */
async function faltanHorasObjetivo(athlete: Athlete): Promise<boolean> {
  const pertenencia = await leerPertenenciaAGrupo(await createClient(), athlete.id);
  return hayQuePedirleDiasYHoras(pertenencia, athlete.weekly_hours_target);
}

/**
 * «Dónde entrenar hoy» — se construye AQUÍ, en el servidor, y no dentro de
 * `HoyScreen`, porque decidir si ofrecer tramos exige traducir la sesión a
 * metros y eso necesita las zonas del atleta. Mandar zonas al cliente para
 * pintar una franja sería pagar dos veces por lo mismo.
 *
 * Coste: las cinco lecturas (en paralelo) de la cascada de zonas —umbral,
 * nivel, catálogo, definiciones y retoques—, y SOLO cuando el día en foco es
 * de carrera. En bici la exigencia sale de la
 * estructura sin zonas (ver abajo) y en el resto de días no se toca la BD.
 */
async function bannerDondeEntrenar(
  athleteId: string,
  view: ReturnType<typeof buildHoyView>,
  assignments: Assignments,
) {
  if (!view.hero) return null;

  const sesion = assignments.find((a) => a.id === view.hero!.id) ?? null;
  if (!sesion) return null;

  return (
    <BannerDondeEntrenar
      sesion={{
        discipline: sesion.discipline_code,
        ejerciciosDeFuerza: sesion.strength.length,
        exigencia: await exigenciaDeSesion(athleteId, sesion),
      }}
    />
  );
}

/**
 * Lo que el terreno tiene que dar hoy. `null` cuando la sesión no lo pide o no
 * se puede saber.
 *
 * La asimetría entre carrera y bici NO es un olvido: las zonas de ciclismo
 * están en W/kg y la potencia no da velocidad sin conocer pendiente, viento y
 * posición. Por eso en bici se llama con la lista de zonas VACÍA, lo que deja
 * pasar solo las series prescritas en metros —esas sí se saben— y descarta las
 * que vienen en minutos, en vez de inventarse un ritmo.
 */
async function exigenciaDeSesion(
  athleteId: string,
  sesion: Assignments[number],
): Promise<Exigencia | null> {
  const disciplina = sesion.discipline_code;
  if (disciplina !== "carrera" && disciplina !== "ciclismo") return null;
  if (disciplina === "ciclismo") return exigenciaPrincipal(sesion.structure, []);

  const supabase = await createClient();
  // Las zonas de su entrenador (la cascada única). Solo hacen falta las de
  // carrera, en segundos: los vatios no entran, de ahí el `null`.
  const disciplinas = await getAthleteZones(supabase, athleteId, {
    ftpWattsEspejo: null,
    bodyWeightKg: null,
  });
  // Sin umbrales leídos no se ofrece «dónde entrenar»: medir la sesión sin
  // zonas descartaría las series en minutos y daría una exigencia a medias.
  if (!disciplinas) return null;

  const zonasDeRitmo = disciplinas.find((d) => d.disciplineKind === "carrera")?.zones ?? [];
  return exigenciaPrincipal(sesion.structure, zonasDeRitmo);
}

/**
 * El saludo de la cabecera. Con su nombre de pila; sin él (una ficha a medio
 * hacer), un «Hola» a secas antes que un «Hola, » colgando.
 */
function saludoDe(athlete: Athlete): string {
  const nombre = athlete.first_name?.trim();
  return nombre ? `Hola, ${nombre}` : "Hola";
}

/**
 * Las sesiones de AYER en las que apuntó dolor y aún no ha dicho cómo se ha
 * levantado, con su título (ayer cae siempre en la ventana de dos semanas).
 */
function mananasDeAyer(lesion: MiLesionLeida, sesiones: Assignments, hoy: string) {
  if (lesion.estado !== "ok" || lesion.tarjetas.length === 0) return [];
  return sesionesParaLaMananaSiguiente(lesion.reportes, hoy).map((id) => ({
    id,
    titulo: sesiones.find((a) => a.id === id)?.title ?? "",
  }));
}

/* ─────────────────────────────────────────────────────────────────  Datos */

type Assignments = Awaited<ReturnType<typeof fetchMyAssignments>>;

interface Loaded {
  assignments: Assignments;
  previousWeek: Assignments;
  micro: Awaited<ReturnType<typeof fetchCurrentMicrocycleTarget>>;
  goalEvents: NonNullable<Awaited<ReturnType<typeof fetchMyGoalEvents>>>;
  lesion: MiLesionLeida;
}

/**
 * Techo para reintentar en modo tolerante. Ver `loadAssignmentsWindow`.
 *
 * No es un timeout: es la frontera entre «esto ha fallado rápido» (PGRST, red,
 * permisos… repetir cuesta calderilla) y «esto ha AGOTADO el tiempo» (57014,
 * unos 10 s de reloj de pared… repetir cuesta otros diez). Un statement timeout
 * de Postgres nunca vuelve en menos de esto; un embed mal escrito nunca tarda
 * tanto.
 */
const FAST_FAILURE_MS = 3_000;

/**
 * Las asignaciones de la ventana, con UN solo viaje a la base de datos en el
 * camino normal y en el peor camino.
 *
 * Aquí vivía una SONDA: como `fetchMyAssignments` se traga su error y devuelve
 * `[]`, desde la página un fallo de BD y un atleta sin plan eran el mismo valor,
 * así que ante un `[]` se lanzaba una segunda consulta `head` solo para
 * preguntarle a la base de datos si seguía viva. El caso que la sonda tenía que
 * cubrir —el statement timeout (57014)— es justo aquel en el que hacía daño: la
 * consulta original expiraba a los ~11 s, la sonda expiraba otros ~10 s, y el
 * atleta pagaba la espera DOBLE para acabar viendo el mismo error. Se ha
 * eliminado: `fetchMyAssignmentsOrThrow` (commit dbb9476) ya distingue «vacío»
 * de «falló» sin preguntar dos veces.
 *
 * El matiz está en que la variante `OrThrow` usa `strictActivities: true`, y eso
 * incluye la SEGUNDA query de `loadAssignments`, la de actividades —
 * un dato accesorio cuyo fallo antes solo se logueaba. Adoptarla a pelo cambiaba
 * «tu plan, sin los emparejamientos» por la pantalla de error: una regresión
 * real, aunque `lib/athlete/queries.ts` no se pueda tocar desde aquí.
 *
 * La composición que la evita sin un segundo viaje en el caso caro:
 *
 *   · Si `OrThrow` tarda en fallar (≥ FAST_FAILURE_MS) fue un timeout: se
 *     propaga SIN reintentar. Es el caso que motivó todo esto — media espera.
 *   · Si falla rápido, se reintenta con la tolerante, y su resultado DESAMBIGUA
 *     cuál de las dos queries se cayó, porque `loadAssignments` solo pide
 *     actividades `if (assignmentIds.length > 0)`:
 *       – devuelve filas → las asignaciones estaban bien y lo que falló fueron
 *         las actividades → se pinta el plan degradado, como antes.
 *       – devuelve `[]`  → la query de asignaciones se cayó (con `[]` no habría
 *         llegado a pedir actividades) → se propaga el error original.
 *     Ese `[]` NUNCA puede ser un vacío legítimo: un vacío legítimo no lanza.
 */
async function loadAssignmentsWindow(range: {
  from: string;
  to: string;
}): Promise<Assignments> {
  const startedAt = Date.now();
  try {
    return await fetchMyAssignmentsOrThrow(range);
  } catch (e) {
    unstable_rethrow(e);
    if (Date.now() - startedAt >= FAST_FAILURE_MS) throw e;

    const tolerant = await fetchMyAssignments(range);
    if (tolerant.length === 0) throw e;

    console.error(
      "[loadHoy] las asignaciones cargan, falló un dato accesorio — se pinta el plan sin emparejamientos de actividades",
      e,
    );
    return tolerant;
  }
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
async function loadHoy(athleteId: string, weekIsos: string[], hoy: string): Promise<Loaded> {
  const prevMonday = parseIso(weekIsos[0]);
  prevMonday.setUTCDate(prevMonday.getUTCDate() - 7);
  const prevWeekIsos = weekIsosOf(isoOfUtc(prevMonday));

  const supabase = await createClient();
  const [all, micro, goalEvents, lesion] = await Promise.all([
    loadAssignmentsWindow({ from: prevWeekIsos[0], to: weekIsos[6] }),
    fetchCurrentMicrocycleTarget(supabase, athleteId, weekIsos[0]),
    fetchMyGoalEvents(supabase, athleteId),
    // Su lesión no tumba la pantalla: si falla, la tarjeta lo dice y el resto sigue.
    leerMiLesion(supabase, athleteId, hoy).catch((e: unknown): MiLesionLeida => {
      console.error("[loadHoy] lesión", e);
      return { estado: "error", error: e instanceof Error ? e.message : String(e) };
    }),
  ]);

  const weekSet = new Set(weekIsos);
  const prevSet = new Set(prevWeekIsos);

  return {
    assignments: all.filter((a) => weekSet.has(a.scheduled_date)),
    previousWeek: all.filter((a) => prevSet.has(a.scheduled_date)),
    micro,
    // Si la lectura falla, Hoy solo pierde las marcas de carrera y la cuenta
    // atrás —no afirma que no haya ninguna—; el fallo ya quedó registrado.
    goalEvents: goalEvents ?? [],
    lesion,
  };
}

/* ───────────────────────────────────────────────────────────────  Mini PMC */

/**
 * Carga de 28 días. El diseño nuevo no le dio sitio —la tendrá la pestaña
 * «Analítica»— pero es dato real y funciona, así que se queda como el acceso
 * «Carga», con la gráfica en su hoja. Va en su propio <Suspense> porque es
 * otra consulta: que tarde no debe frenar la agenda. Sin datos, no hay acceso.
 */
async function MiniPmcSection({ athleteId }: { athleteId: string }) {
  const supabase = await createClient();
  // 28 días a la vista. El cálculo arranca SIEMPRE `PMC_ARRANQUE_DIAS` atrás
  // (lib/actividades/metrics.ts): el CTL de hoy no depende de cuánto se pinte y es
  // el mismo número que ve su entrenador (mismo fichero en las dos apps).
  const pmcPoints = await getAthletePMC(supabase, athleteId, 28);
  if (pmcPoints.length === 0) return null;

  return (
    <AccesoConHoja titulo="Carga" icono={<TrendingUp />} etiqueta="Carga" detalle="Últimos 28 días">
      <section className={styles.pmcSection} aria-labelledby="hoy-carga">
        <div className={styles.sectionHead}>
          <h2 id="hoy-carga" className={styles.sectionTitle}>
            Carga
            <span className={styles.sectionSub}>28 días</span>
          </h2>
          <Link href="/actividades" className={styles.sectionLink}>
            PMC completa
            <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        </div>
        <div className={styles.pmcCard}>
          {/* El envoltorio existe SOLO para ponerle techo al dibujo. `pmc-chart`
              es un SVG con `viewBox` de 720 y `preserveAspectRatio="none"`, o sea
              que al ensancharlo no escala: se ESTIRA en horizontal y solo en
              horizontal — letras al doble de ancho, trazos verticales al doble de
              grosor. Medido antes del rediseño, a 1440px de ventana esta gráfica
              recibía 1168px, 1,6× el techo de 760 que el contrato le pone a
              cualquier gráfica. El tope va aquí y no en `.pmcCard` para que la
              tarjeta siga llenando su columna y lo único que se plante sea el
              dibujo. Ver `.pmcChart` en hoy.module.css. */}
          <div className={styles.pmcChart}>
            <PmcChart points={pmcPoints} variant="mini" />
          </div>
        </div>
      </section>
    </AccesoConHoja>
  );
}

