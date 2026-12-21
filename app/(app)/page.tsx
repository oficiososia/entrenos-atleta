import type { Metadata } from "next";
import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";

import {
  fetchMyAssignments,
  fetchMyAssignmentsOrThrow,
} from "@/lib/athlete/queries";
import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hayQuePedirleDiasYHoras, leerPertenenciaAGrupo } from "@/lib/athlete/dias-horas-del-grupo";
import { getPmcForecastForAthlete } from "@/lib/actividades/cached-queries";
import { fetchCalendarMonthOrThrow } from "@/lib/athlete/calendar";
import { lecturaDeFormaDelPmc } from "@/lib/athlete/semana-del-calendario";
import { formaConTendencia, proximaCarrera, semanaDelPanel } from "@/lib/athlete/panel-de-hoy";
import {
  isoOfUtc,
  parseIso,
  todayIso as computeTodayIso,
  weekIsosOf,
  weekRangeLabel,
} from "@/lib/athlete/agenda";
import { fetchCurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import {
  eventsByDateSet,
  fetchMyGoalEvents,
} from "@/lib/athlete/goal-events";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { exigenciaPrincipal, type Exigencia } from "@/lib/rutas/exigencia";
import { MainAside, Page } from "@/components/layout/layouts";
import { CabeceraDeHoy } from "@/components/hoy/cabecera-de-hoy";
import { NotaDelEntrenadorVista } from "@/components/hoy/nota-del-entrenador";
import { leerNotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador-queries";
import { fetchUnreadCount } from "@/lib/athlete/messages";
import type { AvisoId } from "@/components/hoy/avisos";
import { DescargarApp } from "@/components/pwa/descargar-app";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { sinNingunaConexion } from "@/lib/integraciones/pasos";
import { RELOJ_APAGADO } from "@/lib/intervals-icu/reloj-automatico";
import { BannerDondeEntrenar } from "@/components/hoy/banner-donde-entrenar";
import { hayTiempoDeLaSesion, TiempoDeLaSesion } from "@/components/meteo/tiempo-de-la-sesion";
import { leerMisSitios } from "@/lib/meteo/sitios-queries";
import { ProximosDias } from "@/components/meteo/proximos-dias";
import { TiempoDeLaCabecera } from "@/components/meteo/tiempo-de-la-cabecera";
import { buildHoyView, fechaLarga } from "@/components/hoy/view-model";
import { HoyScreen, type PanelDelServidor } from "@/components/hoy/hoy-screen";
import { TuForma, TuProximaCarrera } from "@/components/hoy/panel";
import { EstaSemana } from "@/components/hoy/panel-semana";
import { AccesoConHoja, Accesos, CLASE_ACCESO_ANCHO } from "@/components/hoy/accesos";
import { Icon } from "@/components/ui/icon";
import { TirarParaRecargar } from "@/components/ui/tirar-para-recargar";
import { HoySkeleton } from "@/components/hoy/hoy-skeleton";
import { EsqueletoSaliente, Pantalla, Revelado } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { HoyEmpty } from "@/components/hoy/hoy-empty";
import { HoyLoadError } from "@/components/hoy/hoy-load-error";
import { TraerAlAbrir } from "@/components/hoy/traer-al-abrir";
import { TuLesion } from "@/components/lesiones/tu-lesion";
import { leerMiLesion, type MiLesionLeida } from "@/lib/lesiones/mi-lesion-queries";
import { dolorPorSesion, lesionesParaElDolor, pideDolor } from "@/lib/lesiones/dolor-del-atleta";
import { sesionesParaLaMananaSiguiente } from "@/lib/lesiones/para-el-atleta";
import { leerElGrupoEnHoy, type ElGrupoEnHoy } from "@/lib/grupo-social/en-hoy-queries";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";
import { InsigniaRecienteVista } from "@/components/hoy/insignia-reciente";
import { GrupoEnHoy } from "@/components/hoy/grupo-en-hoy";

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
    // Escalonada: los bloques de `HoyContent` entran uno detrás de otro, y su
    // esqueleto se va fundiéndose (`EsqueletoSaliente`) al llegar el dato.
    <Pantalla entrada="escalonada">
      {/* Lo entrenado desde el cron, al abrir: si llega, «Hoy» se refresca solo. */}
      <TraerAlAbrir />
      <Suspense
        fallback={
          <EsqueletoSaliente>
            <HoySkeleton />
          </EsqueletoSaliente>
        }
      >
        <HoyContent filterDate={filterDate} />
      </Suspense>
    </Pantalla>
  );
}

async function HoyContent({ filterDate }: { filterDate: string | null }) {
  // FUERA del try: `requireAthlete` redirige (a /login o /sin-vincular) y un
  // redirect de Next viaja como excepción. Atraparlo aquí convertiría "tu
  // sesión ha caducado" en "no hemos podido cargar tus entrenos".
  const athlete = await requireAthlete();

  const todayIso = computeTodayIso();
  const weekIsos = weekIsosOf(todayIso);
  // El grupo (insignia nueva y «Tu grupo»): sale ya, en paralelo con todo, y
  // se pinta en su <Suspense> sin frenar la sesión. Nunca lanza.
  const grupo = leerGrupo();
  // En paralelo con la carga del día. Si falla, no hay aviso: no se le insiste
  // a nadie por un fallo de lectura.
  const integraciones = leerIntegraciones().catch((e: unknown) => {
    unstable_rethrow(e);
    console.error("[HoyPage] integraciones", e);
    return null;
  });
  // TODO lo que no depende de la carga del día sale YA, a la vez que ella
  // (14-nov-2026, carga): antes cada una esperaba a la anterior, y el panel
  // —PMC y semana, lo más pesado— no arrancaba hasta pintar la sesión.
  // Ninguna lectura nueva: son las mismas, antes.
  const sitios = leerMisSitios();
  const faltanHoras = faltanHorasObjetivo(athlete);
  // Si la carga del día falla y se sale antes, que no queden sin atrapar
  // (cuando se esperan más abajo, su fallo llega igual que antes).
  sitios.catch(() => {});
  faltanHoras.catch(() => {});
  const pmc = pmcDeLaSemana(athlete.id, weekIsos, todayIso);
  const calendarioDeLaSemana = leerCalendarioDeLaSemana(weekIsos);
  const foco = promesaPendiente<string | null>();
  const sesionEnFoco = foco.resolver;
  const nota = leerNotaDelEntrenador(athlete.id, athlete.coach_id, foco.promesa);
  // Los mensajes del entrenador sin leer, para el icono del chat de la
  // cabecera (plan de intuitividad, P2). Un recuento sin filas; si falla, 0.
  const sinLeer = fetchUnreadCount(athlete.id).catch(() => 0);

  let loaded: Loaded;
  try {
    loaded = await loadHoy(athlete.id, weekIsos, todayIso);
  } catch (e) {
    sesionEnFoco(null);
    // `unstable_rethrow` deja pasar redirect/notFound y cualquier señal interna
    // de Next; solo se queda con los fallos de verdad.
    unstable_rethrow(e);
    console.error("[HoyPage] carga fallida", e);
    return (
      <Page className={styles.body}>
        <TirarParaRecargar />
        <CabeceraDeHoy pendientes={[]} fecha={fechaLarga(todayIso)} saludo={saludoDe(athlete)} />
        <HoyLoadError
          detail={e instanceof Error ? e.message : undefined}
        />
      </Page>
    );
  }

  const { assignments, previousWeek, micro, goalEvents, lesion } = loaded;
  const panel = { ...panelDeHoy(weekIsos, todayIso, goalEvents, pmc, calendarioDeLaSemana), ...panelDelGrupo(grupo) };

  // Un `?day=` fuera de la semana en curso no tiene celda en la tira: se
  // ignora y manda hoy. Para mirar un día cualquiera está /calendario/dia/…
  const weekSet = new Set(weekIsos);
  const focusIso =
    filterDate && weekSet.has(filterDate) ? filterDate : todayIso;

  // El interruptor del reloj automático (lib/intervals-icu/reloj-automatico.ts):
  // apagado, ni «Mandar al reloj» ni sus promesas. Sin lectura, apagado.
  const reloj = (await integraciones)?.reloj ?? RELOJ_APAGADO;
  const relojAutomatico = reloj.automatico;

  const view = buildHoyView({
    assignments,
    micro,
    todayIso,
    focusIso,
    eventsByDate: eventsByDateSet(goalEvents),
    conIntervals: await conIntervals(integraciones),
  });

  // EL TIEMPO (components/meteo): la tarjeta del día en foco va con la sesión
  // y «Próximos días», debajo de «Esta semana». Sin localidad guardada, UNA
  // sola invitación en toda la pantalla: en el sitio de la tarjeta si ese día
  // la hay; si no, en el de «Próximos días».
  const sesionesDelFoco = assignments.filter((a) => a.scheduled_date === view.focusIso);
  const conTarjetaDelTiempo = assignments.length > 0 && hayTiempoDeLaSesion(view.focusIso, sesionesDelFoco);
  panel.proximos = (
    <ProximosDias conLocalidad={(await sitios).sitios.length > 0} invitar={!conTarjetaDelTiempo} />
  );

  // La nota del entrenador: su último mensaje (prefiere el de la sesión en
  // foco, que ya se sabe). Leída desde el principio; si falla, no hay nota.
  sesionEnFoco(view.hero?.id ?? null);

  // La nota, a la vista y no tras un acceso (Amanecer, 2-nov-2026): el
  // entrenador también está en «Hoy».
  panel.nota = <NotaDelEntrenadorVista nota={await nota} />;

  // Los accesos que salen del servidor (la rejilla bajo la sesión, ver
  // components/hoy/accesos.tsx): solo lo que NO es contenido del panel. La
  // semana y la carga, que fueron accesos el 28-oct, están a la vista.
  const accesos = {
    lesion: (
      <AccesoLesion
        lectura={lesion}
        mananas={mananasDeAyer(lesion, [...previousWeek, ...assignments], todayIso)}
        hoy={todayIso}
      />
    ),
    descargar: <DescargarApp variante="enlace" className={styles.descargar} />,
  };

  return (
    // `<Page>` es la primitiva que envuelve las catorce rutas: aporta el tope
    // de 1440px, el centrado y el relleno lateral que crece con la pantalla.
    // `styles.body` viaja como `className` porque lo que sigue siendo de
    // «Hoy» —la columna y su aire de 14px— no es asunto de la primitiva. El
    // porqué del relleno, en la cabecera de `.body` en hoy.module.css.
    <Page className={styles.body}>
      {/* Tirar hacia abajo, arriba del todo, vuelve a pedir la pantalla (solo
          datos: «Traer ya» sigue siendo un botón). Fijo: no ocupa sitio. */}
      <TirarParaRecargar />
      <EntradaEscalonada className="contents">
        {/* Marca y campana, fecha y saludo. Lo PENDIENTE (disponibilidad,
            reloj) sale de uno en uno en una ventana al entrar y está siempre
            tras la campana. Ver components/hoy/avisos.ts. */}
        <CabeceraDeHoy
          fecha={view.phaseLabel ? `${view.fechaLarga} · ${view.phaseLabel}` : view.fechaLarga}
          saludo={saludoDe(athlete)}
          // El tiempo de ahora junto al saludo; se suspende solo. UNA vez (QA
          // 9-nov): con la tarjeta del tiempo de la sesión debajo, que ya dice
          // qué hora conviene, el chip sobra.
          tiempo={conTarjetaDelTiempo ? null : <TiempoDeLaCabecera />}
          mensajes={{ sinLeer: await sinLeer }}
          conectable={reloj.conectable}
          pendientes={avisosPendientes(
            await faltanHoras,
            await mostrarAvisoIntegraciones(integraciones),
          )}
        />

        {assignments.length === 0 ? (
          // Sin entrenos esta semana, el mismo panel con el vacío en el sitio
          // de la sesión: la forma y la carrera siguen siendo suyas.
          <MainAside
            className={styles.split}
            aside={
              <EntradaEscalonada className={styles.col}>
                {panel.forma}
                {panel.carrera}
                {accesos.descargar}
              </EntradaEscalonada>
            }
          >
            <EntradaEscalonada className={styles.col}>
              <HoyEmpty todayIso={todayIso} rango={weekRangeLabel(weekIsos)} />
              <Accesos>{accesos.lesion}</Accesos>
              {panel.semana}
              {panel.sinCarrera}
              {panel.insignia}
              {panel.nota}
              {panel.grupo}
              {panel.proximos}
            </EntradaEscalonada>
          </MainAside>
        ) : (
          <HoyScreen
            view={view}
            // Para el sello al marcarla hecha: «¡Bien, Carla!».
            nombre={athlete.first_name?.trim() || null}
            panel={panel}
            accesos={{ ...accesos, dondeEntrenar: await bannerDondeEntrenar(athlete.id, view, assignments) }}
            // El tiempo del día en foco, si tiene algo por hacer al aire libre
            // (components/meteo/tiempo-de-la-sesion.tsx). Se suspende solo:
            // Open-Meteo no frena la sesión.
            tiempo={
              <TiempoDeLaSesion fecha={view.focusIso} sesiones={sesionesDelFoco} />
            }
            dolor={lesion.estado === "ok" && pideDolor(lesion.tarjetas) ? dolorPorSesion(lesion.reportes) : null}
            lesionesDelDolor={lesion.estado === "ok" ? lesionesParaElDolor(lesion.tarjetas) : []}
            relojAutomatico={relojAutomatico}
          />
        )}
      </EntradaEscalonada>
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
  hoy,
}: {
  lectura: MiLesionLeida;
  mananas: readonly { id: string; titulo: string }[];
  hoy: string;
}) {
  if (lectura.estado === "sin-migracion") return null;
  if (lectura.estado === "ok" && lectura.tarjetas.length === 0 && lectura.altas.length === 0) return null;
  const t = lectura.estado === "ok" ? (lectura.tarjetas[0] ?? null) : null;
  const alta = lectura.estado === "ok" && !t ? (lectura.altas[0] ?? null) : null;
  const restriccion = t
    ? t.recuperacion === "pedida"
      ? "Esperando a tu entrenador"
      : (t.noPuedes[0] ?? t.mejorEvita[0] ?? t.etapa ?? null)
    : null;
  return (
    <AccesoConHoja
      titulo="Tu lesión"
      className={CLASE_ACCESO_ANCHO}
      icono={<Icon name="pulso" />}
      etiqueta={lectura.estado === "ok" && lectura.tarjetas.length > 1 ? "Tus lesiones" : "Tu lesión"}
      detalle={t ? [t.zona, restriccion].filter(Boolean).join(" · ") : alta ? `${alta.zona} · ${alta.texto}` : "No se ha podido leer"}
      aviso={mananas.length > 0}
    >
      <TuLesion lectura={lectura} mananas={mananas} hoy={hoy} />
    </AccesoConHoja>
  );
}

/** ¿Tiene intervals.icu conectado? (para el «Cómo grabarlo» de lo marcado sin datos). */
async function conIntervals(
  p: Promise<Awaited<ReturnType<typeof leerIntegraciones>> | null>,
): Promise<boolean> {
  const r = await p;
  // El id en la ficha sin token ya no trae nada: sin reloj automático, no hay
  // «Cómo grabarlo» que valga (lib/intervals-icu/reloj-automatico.ts).
  return r ? r.reloj.automatico && !sinNingunaConexion(r.entrada) : false;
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
  if (!r) return false;
  // Sin alta de OAuth nadie recibe nada solo, tampoco quien se enlazó a mano
  // antes del 20-dic: a todos se les dice cómo hacerlo mientras (descargar y
  // subir). Con alta, como siempre: a quien no tiene ninguna conexión.
  return r.reloj.conectable ? sinNingunaConexion(r.entrada) : true;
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
 * Una sola ventana de consulta para las DOS semanas: lunes-de-la-semana-pasada
 * → domingo-de-esta. La semana pasada ya no pinta cifras (desde el 29-oct la
 * semana sale de las cuentas del calendario, en el panel); se sigue leyendo
 * porque «ayer» puede caer en ella —un lunes— y la pregunta de la mañana
 * siguiente de la lesión necesita el título de esa sesión (`mananasDeAyer`).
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

/* ─────────────────────────────────────────────────────────────────  Panel */

/**
 * El panel de «Hoy» (29-oct-2026): «Esta semana», «Tu forma» y «Tu próxima
 * carrera». La semana y la forma leen el calendario y el PMC, cada una en su
 * `<Suspense>`: que tarden no frena la sesión de hoy. Las dos piden el MISMO
 * PMC (`getPmcForecastForAthlete` va con `React.cache`: un solo viaje), desde
 * el día que haga falta —el lunes o hace siete días, lo que caiga antes, para
 * la tendencia— hasta el domingo (la previsión de lo que queda).
 */
function panelDeHoy(
  semana: string[],
  hoy: string,
  eventos: Loaded["goalEvents"],
  pmc: ReturnType<typeof getPmcForecastForAthlete>,
  calendario: Promise<CalendarioDeLaSemana | null>,
): PanelDelServidor {
  const { siguiente, proximas } = proximaCarrera(eventos, hoy);
  return {
    semana: (
      <Revelado fallback={<div className={`vidrio ${styles.panelEsperando}`} aria-hidden />}>
        <SemanaDelPanel semana={semana} hoy={hoy} pmc={pmc} calendario={calendario} />
      </Revelado>
    ),
    forma: (
      <Revelado fallback={<div className={`vidrio ${styles.panelEsperando}`} aria-hidden />}>
        <FormaDelPanel pmc={pmc} />
      </Revelado>
    ),
    // Sin carrera, la invitación a apuntarla sube a la columna principal,
    // bajo la semana (plan de intuitividad, P4): al pie quedaba a tres
    // pantallas. Con carrera, la tarjeta sigue en la columna que acompaña.
    ...(siguiente
      ? { carrera: <TuProximaCarrera siguiente={siguiente} proximas={proximas} hoy={hoy} /> }
      : { sinCarrera: <TuProximaCarrera siguiente={null} proximas={0} hoy={hoy} /> }),
  };
}

/**
 * El PMC del panel, desde el día que haga falta —el lunes o hace siete días,
 * lo que caiga antes, para la tendencia— hasta el domingo (la previsión de lo
 * que queda). Se lanza al empezar `HoyContent` (ver allí); `React.cache` hace
 * que «Tu forma» y «Esta semana» compartan el mismo viaje. Una promesa que ya
 * se ha atrapado: un fallo lo pinta cada sección, no tumba nada.
 */
function pmcDeLaSemana(athleteId: string, semana: string[], hoy: string): ReturnType<typeof getPmcForecastForAthlete> {
  const historico = Math.max(7, diasEntre(semana[0], hoy)) + 1;
  const futuro = Math.max(0, diasEntre(hoy, semana[6]));
  const p = getPmcForecastForAthlete(athleteId, historico, futuro);
  p.catch(() => {});
  return p;
}

type CalendarioDeLaSemana = Awaited<ReturnType<typeof fetchCalendarMonthOrThrow>>;

/** Las cuentas del calendario de la semana (lunes-domingo), para «Esta semana». `null` si falla. */
function leerCalendarioDeLaSemana(semana: string[]): Promise<CalendarioDeLaSemana | null> {
  const [y, m] = semana[0].split("-").map(Number);
  return fetchCalendarMonthOrThrow(y, m, { first: semana[0], last: semana[6] }).catch((e: unknown) => {
    unstable_rethrow(e);
    console.error("[HoyPage] semana", e);
    return null;
  });
}

/* ─────────────────────────────────────────────────────────────────  Grupo */

/**
 * El grupo en «Hoy» (Amanecer, «Borja y el grupo en Hoy»): UNA lectura
 * (`leerElGrupoEnHoy`: ficha, insignias, feed y meta en paralelo) que pintan
 * dos huecos del panel: la insignia nueva, tras «Esta semana», y «Tu grupo»,
 * tras la nota del entrenador. Sin grupo o sin consentimiento, ninguno pinta
 * nada; si la lectura falla, se dice en el hueco del grupo.
 */
function leerGrupo(): Promise<ElGrupoEnHoy> {
  return createClient()
    .then((supabase) => leerElGrupoEnHoy(supabase, hoyEnMadrid()))
    .catch((e: unknown): ElGrupoEnHoy => {
      unstable_rethrow(e);
      console.error("[HoyPage] grupo", e);
      return { estado: "fallo" };
    });
}

function panelDelGrupo(grupo: Promise<ElGrupoEnHoy>): Pick<PanelDelServidor, "insignia" | "grupo"> {
  return {
    insignia: (
      <Revelado fallback={null}>
        <InsigniaDelPanel grupo={grupo} />
      </Revelado>
    ),
    grupo: (
      <Revelado fallback={null}>
        <GrupoDelPanel grupo={grupo} />
      </Revelado>
    ),
  };
}

async function InsigniaDelPanel({ grupo }: { grupo: Promise<ElGrupoEnHoy> }) {
  const g = await grupo;
  if (g.estado !== "ok") return null;
  if (g.insignia) return <InsigniaRecienteVista insignia={g.insignia} />;
  return g.insigniaFallo ? (
    <p role="alert" className={`vidrio ${styles.panelFallo}`}>
      No se han podido leer tus insignias.
    </p>
  ) : null;
}

async function GrupoDelPanel({ grupo }: { grupo: Promise<ElGrupoEnHoy> }) {
  const g = await grupo;
  if (g.estado === "fallo") {
    return (
      <p role="alert" className={`vidrio ${styles.panelFallo}`}>
        No se ha podido leer tu grupo.
      </p>
    );
  }
  if (g.estado !== "ok" || !g.grupo) return null;
  return <GrupoEnHoy {...g.grupo} hoy={hoyEnMadrid()} />;
}

/** Una promesa y su `resolve`, para dar un valor que aún no se sabe (la sesión en foco de la nota). */
function promesaPendiente<T>(): { promesa: Promise<T>; resolver: (v: T) => void } {
  let resolver: (v: T) => void = () => {};
  const promesa = new Promise<T>((r) => {
    resolver = r;
  });
  return { promesa, resolver };
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

type LeerPmc = ReturnType<typeof getPmcForecastForAthlete>;

/** «Tu forma». Un fallo de lectura se dice; sin carga todavía, la sección no sale. */
async function FormaDelPanel({ pmc }: { pmc: LeerPmc }) {
  const p = await pmc.catch((e: unknown) => {
    unstable_rethrow(e);
    console.error("[HoyPage] forma", e);
    return null;
  });
  if (!p || (p.estado === "error" && p.historical.length === 0)) return <TuForma lectura={{ estado: "error" }} />;
  return <TuForma lectura={{ estado: "ok", forma: formaConTendencia(p.historical) }} />;
}

/**
 * «Esta semana», con las cuentas del calendario: su lectura de la semana
 * (`fetchCalendarMonthOrThrow` con el rango lunes-domingo) y el PMC para el
 * TSS hecho. Si el calendario no se puede leer, se dice; sin PMC solo el TSS
 * hecho queda en «—».
 */
async function SemanaDelPanel({
  semana,
  hoy,
  pmc,
  calendario,
}: {
  semana: string[];
  hoy: string;
  pmc: LeerPmc;
  calendario: Promise<CalendarioDeLaSemana | null>;
}) {
  const [cal, forma] = await Promise.all([
    calendario,
    pmc.then(lecturaDeFormaDelPmc, (e: unknown) => {
      unstable_rethrow(e);
      console.error("[HoyPage] PMC de la semana", e);
      return { estado: "error" as const };
    }),
  ]);
  if (!cal) {
    return (
      <p role="alert" className={`vidrio ${styles.panelFallo}`}>
        No se ha podido leer tu semana.
      </p>
    );
  }
  return <EstaSemana semana={semanaDelPanel(semana, cal.days, hoy, forma)} rango={weekRangeLabel(semana)} />;
}

export const metadata: Metadata = { title: "Hoy" };
