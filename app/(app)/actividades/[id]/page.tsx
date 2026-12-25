import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Briefcase, ChevronRight, ExternalLink, Flag, Home } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { CifraClave, CifrasClave } from "@/components/ui/cifra-clave";
import { buttonClassName } from "@/components/ui/button-clases";

import { cn } from "@/lib/utils";

import { createClient } from "@/lib/supabase/server";
import { DISCIPLINE_META, sportLabel } from "@/lib/actividades/discipline";
import { getSportConfig } from "@/lib/actividades/discipline-config";
import {
  cadenceLabel,
  formatCadence,
  formatCalories,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  formatSpeed,
  formatTimeShort,
  intensityLabel,
  conDato,
  SIN_DATO,
} from "@/lib/actividades/format";
import { largosTotales, swolfMedio } from "@/lib/actividades/largos";
import { leerDetalleCompleto } from "@/lib/actividades/detalle-queries";
import { ZoneBars } from "@/components/actividades/zone-bars";
import {
  StreamsChart,
  type CompactStreams,
} from "@/components/actividades/streams-chart";
import { ComplianceRibbon } from "@/components/actividades/compliance-ribbon";
import { AutoIntervalsList } from "@/components/actividades/auto-intervals-list";
import { buildOverlay, type OverlaySpan } from "@/lib/actividades/overlay";
import { detectIntervals } from "@/lib/actividades/intervals-detect";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import { requireAthlete } from "@/lib/auth";
import { esIdIntervals, esIdTp, etiquetaOrigen, type Actividad } from "@/lib/actividades/fusion";
import { leerActividad } from "@/lib/actividades/leer";
import { traerDetalleIcu } from "@/lib/intervals-icu/detalle";
import { detectarAlLlegar } from "@/lib/segmentos/al-llegar";
import { leerSegmentosDeLaSesion } from "@/lib/segmentos/segmentos-queries";
import { getIcuToken } from "@/lib/intervals-icu/rpc";
import { fetchMyAssignments, type AthleteAssignment } from "@/lib/athlete/queries";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";
import { DetalleDelRecorrido, hayDetalleDelRecorrido } from "@/components/actividades/detalle-del-recorrido";
import { tipoSiAporta } from "@/lib/actividades/tipo-si-aporta";
import { MapaDelRecorrido } from "@/components/actividades/mapa-del-recorrido";
import { SegmentosDeLaActividad } from "@/components/segmentos/segmentos-de-la-actividad";
import {
  AvisoSoloTrainingPeaks,
  hayNotasDeTrainingPeaks,
  NotasDeTrainingPeaksCard,
} from "@/components/actividades/trainingpeaks-notas";
import type { ZoneBucket } from "@/lib/actividades/zones";
import { Page } from "@/components/layout/layouts";
import { Badge } from "@/components/ui/badge";
import { SportIcon, SPORT_COLOR } from "@/components/icons/sport";
import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";
import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { todayIso } from "@/lib/athlete/agenda";
import { tituloDelDia } from "@/lib/athlete/vista-del-calendario";
import { hrefDeLaFicha } from "@/lib/detalle-sesion/enlace";

import styles from "@/components/actividades/actividades.module.css";
import s from "@/components/actividades/pantalla.module.css";
import { Compartido, IR_AL_DETALLE, Pantalla, VOLVER } from "@/components/layout/transiciones";

/**
 * LA ACTIVIDAD, de cualquier fuente (`lib/actividades`): la de intervals.icu
 * con lo que aporte su gemela de TrainingPeaks, o la que solo llega por
 * TrainingPeaks (`sin_hora`), que trae el resumen y lo que el atleta anotó,
 * pero ni hora ni streams.
 *
 * Amanecer (2-nov-2026): hermana del detalle de la sesión planificada
 * (`components/detalle-sesion/ficha-de-sesion.tsx`). El cielo arriba con el día en grande; el
 * héroe de vidrio con la disciplina, el título, las cifras grandes y la ruta;
 * lo que tocaba, si casó con una sesión; y el resto —cifras, zonas, la
 * gráfica, el recorrido— en tarjetas de vidrio.
 */
type ActivityFull = Actividad;

interface DetailRow {
  hr_zone_buckets: ZoneBucket[] | null;
  power_zone_buckets: ZoneBucket[] | null;
  streams: CompactStreams | null;
  laps: unknown[] | null;
}

const TODO_EL_DETALLE = [
  "hr_zone_buckets",
  "power_zone_buckets",
  "pace_zone_times",
  "streams",
  "laps",
] as const;

/**
 * La actividad y su detalle, fundidos. Un fallo de consulta NO es «esta
 * actividad no existe»: lanzar lleva al `error.tsx` de (app), que ofrece
 * reintentar, en vez de a un 404.
 */
async function fetchActivity(id: string): Promise<ActivityFull | null> {
  const supabase = await createClient();
  const r = await leerActividad(supabase, id, {
    completa: true,
    detalle: TODO_EL_DETALLE,
  });
  if (!r.ok) {
    console.error("[actividad] lectura", r.error);
    throw new Error("No hemos podido cargar esta actividad.");
  }
  return r.actividad;
}

/** El detalle, o `null` si ninguna fuente tiene NADA guardado todavía. */
function detalleDe(a: ActivityFull): DetailRow | null {
  const d = a.detalle;
  if (!d) return null;
  const vacio = Object.values(d).every((v) => v == null || (Array.isArray(v) && v.length === 0));
  return vacio ? null : (d as unknown as DetailRow);
}

/**
 * Sin detalle guardado, se pide a intervals.icu (con el permiso del atleta).
 * Devuelve si se trajo algo. Con la serie llega su traza resumida, y con la
 * traza recién guardada se miden sus pasos por los segmentos del atleta
 * (`detectarAlLlegar`: es el ÚNICO sitio de Nexo que guarda una traza; nunca
 * tumba la página).
 */
async function traerDetalleQueFalta(a: ActivityFull, athleteId: string): Promise<boolean> {
  if (a.intervals_id) {
    const token = await getIcuToken(athleteId);
    if (!token) return false;
    const supabase = await createClient();
    const r = await traerDetalleIcu({
      supabase,
      icuActivityId: a.intervals_id,
      credential: { kind: "athlete-token", accessToken: token },
    });
    if (r.ok) await detectarAlLlegar(supabase, a.intervals_id);
    return r.ok;
  }
  return false;
}

/**
 * LO QUE TOCABA: la sesión del plan con la que casó esta actividad, leída como
 * la lee el detalle del día (`fetchMyAssignments`): emparejada en la base
 * (`matched_assignment_id`) o casada por día y deporte, que es como casa lo que
 * llega solo por TrainingPeaks. `null` si no casó con ninguna. Accesorio: si
 * la lectura falla, `fetchMyAssignments` lo registra y devuelve vacío, y la
 * pantalla solo deja de comparar con lo prescrito.
 */
async function leerLoQueTocaba(actividadId: string, dia: string): Promise<AthleteAssignment | null> {
  const delDia = await fetchMyAssignments({ from: dia, to: dia });
  return (
    delDia.find(
      (a) => a.scheduled_date === dia && a.actividades_emparejadas.some((m) => m.activity.id === actividadId),
    ) ?? null
  );
}

/** «95 % del plan», o nada si no hay con qué comparar. */
function delPlan(hecho: number | null | undefined, plan: number | null): string | undefined {
  if (!hecho || !plan || plan <= 0) return undefined;
  return `${Math.round((hecho / plan) * 100)} % del plan`;
}

type TabKey = "resumen" | "recorrido" | "zonas";

const TAB_LABELS: Record<TabKey, string> = {
  resumen: "Resumen",
  recorrido: "Recorrido",
  zonas: "Zonas",
};

export default async function ActivityDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  // Id canónico: el de intervals.icu (`i` + dígitos) o el de TrainingPeaks
  // (`tp-<uuid>`).
  if (!esIdTp(id) && !esIdIntervals(id)) notFound();

  const firstActivity = await fetchActivity(id);
  if (!firstActivity) notFound();
  // Pedida por el id de TrainingPeaks de una sesión que también está en
  // intervals.icu: la actividad es UNA, con el id de intervals.icu.
  if (firstActivity.id !== id) redirect(`/actividades/${firstActivity.id}`);

  let activity: ActivityFull = firstActivity;
  let detail: DetailRow | null = detalleDe(firstActivity);

  // Sin detalle guardado: se pide a su fuente (camino excepcional) y se relee.
  if (!detail) {
    const athleteParaDetalle = await requireAthlete();
    if (await traerDetalleQueFalta(activity, athleteParaDetalle.id)) {
      activity = (await fetchActivity(id)) ?? activity;
      detail = detalleDe(activity);
    }
  }

  const cfg = getSportConfig(activity.sport_type);
  // El enlace a intervals.icu si la tiene (y un rótulo discreto del origen).
  const intervalsUrl = activity.intervals_id
    ? `https://intervals.icu/activities/${activity.intervals_id}`
    : null;
  const origen = etiquetaOrigen(activity);
  const tipo = tipoSiAporta(activity.sport_type, activity.name);
  // El día, de los diez primeros caracteres de `start_date_local` (la fecha
  // local): sin hora es la medianoche UTC, y formatearla en la zona del
  // servidor podría caer en el día anterior.
  const dia = activity.start_date_local.slice(0, 10);
  const notasTp = {
    rpe: activity.rpe,
    sensacion: activity.sensacion,
    comentarioAtleta: activity.comentario_atleta,
    comentarioEntrenador: activity.comentario_entrenador,
  };

  // Overlay del plan: aplanamos la `WorkoutStructure` del entreno con el que
  // casó y la estiramos a la duración real de la actividad para pintarla sobre
  // los streams. Si no casó o no tiene estructura, no se pinta nada.
  const plan = await leerLoQueTocaba(activity.id, dia);
  const overlay: OverlaySpan[] =
    plan?.structure && cfg.discipline && activity.moving_time_s
      ? buildOverlay(plan.structure, activity.moving_time_s, cfg.discipline)
      : [];

  // Intervalos auto-detectados sobre los streams reales. Pasamos los umbrales
  // fisiológicos del atleta autenticado (la página exige sesión arriba en el
  // árbol — no recargamos sesión si ya tenemos `requireAthlete` cacheado).
  const athlete = await requireAthlete();
  // Los umbrales VIGENTES (los de sus zonas, los de su entrenador): las
  // etiquetas Z1–Z8 de los intervalos tienen que decir lo mismo que /zonas.
  // Si no se pueden leer, no se etiqueta nada antes que etiquetar con otros.
  const physiology = await getUmbralesVigentes(
    await createClient(),
    athlete.id,
    typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0
      ? athlete.body_weight_kg
      : null,
  );
  const autoIntervals =
    detail?.streams && physiology
      ? detectIntervals(detail.streams, cfg.discipline, physiology)
      : [];
  const intervalMarkers = autoIntervals.map((iv) => ({
    at_s: iv.start_s,
    label: iv.zone != null ? `Z${iv.zone}` : undefined,
  }));

  // Lo reconstruido de la serie (mapa, altitud, parciales, vueltas, largos,
  // marcas y clima): de sus streams o de lo guardado de su .FIT.
  const datos = await leerDetalleCompleto(await createClient(), activity);
  const largos = datos.detalle?.largos ?? [];
  const swolfAvg = cfg.showSwimLengths ? swolfMedio(largos) : null;
  const lengthsCount = cfg.showSwimLengths
    ? largosTotales(activity.distance_m, activity.pool_length ?? datos.detalle?.piscina_m)
    : null;

  const showPower = cfg.showPower && activity.average_watts != null;
  // En natación la cadencia de la actividad es la de brazada.
  const cadenceValue = activity.average_cadence;

  // Las cifras de la pestaña «Resumen», agrupadas por lo que miden. Un grupo
  // sin ninguna cifra no se pinta.
  type Cifra = { etiqueta: string; valor: string };
  const marcha: Cifra[] = [];
  if (activity.elapsed_time_s != null && activity.elapsed_time_s !== activity.moving_time_s) {
    marcha.push({ etiqueta: "Tiempo total", valor: formatDuration(activity.elapsed_time_s) });
  }
  if (cfg.showMaxSpeed && activity.max_speed != null) {
    marcha.push(
      cfg.discipline === "carrera"
        ? { etiqueta: "Ritmo máx", valor: formatIntensity(activity.max_speed, cfg.discipline) }
        : { etiqueta: "Vel. máx", valor: formatSpeed(activity.max_speed) },
    );
  }
  if (cfg.showSwimLengths && swolfAvg != null) {
    marcha.push({ etiqueta: "SWOLF medio", valor: String(swolfAvg) });
  }
  if (!cfg.showSwimLengths && cfg.showElevation && activity.calories != null) {
    marcha.push({ etiqueta: "Calorías", valor: formatCalories(activity.calories) });
  }
  const cuerpo: Cifra[] = [];
  if (activity.has_heartrate) {
    cuerpo.push({ etiqueta: "FC media", valor: formatHR(activity.average_heartrate) });
    cuerpo.push({ etiqueta: "FC máxima", valor: formatHR(activity.max_heartrate) });
  }
  if (cfg.cadenceKind != null && cadenceValue != null) {
    cuerpo.push({ etiqueta: cadenceLabel(cfg.cadenceKind), valor: formatCadence(cadenceValue, cfg.cadenceKind) });
  }
  const potencia: Cifra[] = [];
  if (showPower) {
    potencia.push({ etiqueta: "Potencia media", valor: formatPower(activity.average_watts) });
    if (activity.weighted_average_watts != null) {
      potencia.push({ etiqueta: "Potencia norm.", valor: formatPower(activity.weighted_average_watts) });
    }
    if (activity.max_watts != null) {
      potencia.push({ etiqueta: "Potencia máx", valor: formatPower(activity.max_watts) });
    }
    if (activity.kilojoules != null) {
      potencia.push({ etiqueta: "Trabajo", valor: `${Math.round(activity.kilojoules)} kJ` });
    }
  }
  // Una cifra sin dato («—») no se pinta: ni en el héroe ni en los grupos.
  const cifrasDelHeroe = conDato<Cifra>([
    { etiqueta: "Distancia", valor: formatDistance(activity.distance_m, cfg.discipline) },
    { etiqueta: "Tiempo móvil", valor: formatDuration(activity.moving_time_s) },
    { etiqueta: intensityLabel(cfg.discipline), valor: formatIntensity(activity.average_speed_ms, cfg.discipline) },
    cfg.showElevation
      ? { etiqueta: "Desnivel +", valor: formatElevation(activity.total_elevation_gain) }
      : cfg.showSwimLengths
        ? { etiqueta: "Largos", valor: lengthsCount != null ? String(lengthsCount) : SIN_DATO }
        : { etiqueta: "Calorías", valor: formatCalories(activity.calories) },
  ]);
  const gruposSecundarios = [
    { nombre: "Tiempo y velocidad", cifras: conDato(marcha) },
    { nombre: "Pulso y cadencia", cifras: conDato(cuerpo) },
    { nombre: "Potencia", cifras: conDato(potencia) },
  ].filter((g) => g.cifras.length > 0);

  const sportColor = cfg.discipline ? SPORT_COLOR[cfg.discipline] : "text-[color:var(--color-fg-muted)]";

  // ---- Tabs (mobile only) ----
  const hasHrZones = !!detail?.hr_zone_buckets?.length;
  const hasPowerZones = !!(cfg.showPower && detail?.power_zone_buckets?.length);
  const hasStreams = !!detail?.streams;
  const hasZonesTab = hasHrZones || hasPowerZones || hasStreams;

  // El mapa va arriba y fuera de las pestañas: la de «Recorrido» solo existe si
  // hay algo más (altitud, parciales, vueltas, largos, marcas o clima).
  const traza = datos.detalle?.traza ?? null;
  // «Mis segmentos» de esta salida: solo si es de bici o carrera con su traza resumida guardada (la de
  // intervals.icu si la tiene; si no, la del fichero de TrainingPeaks que importó su entrenador). Con ella salen
  // «Crear segmento», los segmentos por los que pasó y las subidas que se le proponen. SOLO SE LEE: los pasos ya
  // estaban medidos y las subidas se calculan al pintar.
  const deSegmentos = traza ? await leerSegmentosDeLaSesion(activity) : null;
  const origenDeSegmento = deSegmentos?.actividadId ?? null;
  const haySegmentos = !!deSegmentos && (deSegmentos.pasos === null || deSegmentos.pasos.length > 0 || deSegmentos.subidas.length > 0);
  const hasRecorridoTab = hayDetalleDelRecorrido(datos) || haySegmentos;

  const orderByDiscipline: TabKey[] = ["resumen", "recorrido", "zonas"];

  const tabAvailable: Record<TabKey, boolean> = {
    resumen: true,
    recorrido: hasRecorridoTab,
    zonas: hasZonesTab,
  };

  const availableTabs = orderByDiscipline.filter((k) => tabAvailable[k]);

  const rawTab = (await searchParams).tab;
  const requested = (rawTab ?? "resumen") as TabKey;
  const activeTab: TabKey = availableTabs.includes(requested)
    ? requested
    : "resumen";

  // Visibilidad por pestaña: por debajo de 1024px solo se ve la sección de la
  // pestaña activa; a partir de ahí se ve TODO, porque en escritorio no hay
  // pestañas (la barra lleva `lg:hidden`) y el documento se reparte en filas.
  //
  // Ojo al escribir JSX con esto: `tabClass` mete `block`/`hidden`, y `cn` es
  // `twMerge`, así que si la misma cadena de clases trae además un `grid` o un
  // `flex` sin prefijo, twMerge se queda con el último y el otro no llega nunca
  // al navegador. La regla de la pantalla es tenerlos separados: la visibilidad
  // en un elemento, la maqueta en otro (o con prefijo `sm:`/`lg:`, que twMerge
  // no cruza con las clases sin prefijo).
  const tabClass = (k: TabKey) =>
    cn(activeTab === k ? "block" : "hidden", "lg:block");

  const tabHref = (k: TabKey) =>
    k === "resumen"
      ? `/actividades/${activity.id}`
      : `/actividades/${activity.id}?tab=${k}`;

  const disciplinaMeta = cfg.discipline ? DISCIPLINE_META[cfg.discipline] : null;
  // Lo que tocaba frente a lo hecho: solo lo que el plan prescribió.
  const planT = plan?.planned?.duration_s || null;
  const planD = plan?.planned?.distance_m || null;
  const cifrasDelPlan = [
    planT
      ? { etiqueta: "Tiempo del plan", valor: formatDuration(planT), detalle: delPlan(activity.moving_time_s, planT) }
      : null,
    planD
      ? {
          etiqueta: "Distancia del plan",
          valor: formatDistance(planD, cfg.discipline),
          detalle: delPlan(activity.distance_m, planD),
        }
      : null,
  ].filter((c) => c != null);

  return (
    /* `<Page>` pone la medida y `.documento` (`actividades.module.css`) es la
     * rejilla que en escritorio sube «Ver en intervals.icu» a la primera fila,
     * junto al «‹ Actividades». El porqué de cada clase de ancho está escrito
     * allí; el aspecto Amanecer, en `pantalla.module.css`.
     *
     * LAS PESTAÑAS siguen apagadas en escritorio: quien abre el detalle de un
     * entreno en un monitor viene a verlo entero y a comparar la gráfica con
     * los intervalos y con las zonas, y cada pestaña es una navegación de
     * servidor con `?tab=`. En su lugar, filas que emparejan lo que se explica
     * junto (las dos zonas, la gráfica con sus intervalos).
     */
    <Pantalla entrada="escalonada">
      <Cielo>
        <Page>
          <div className={styles.documento}>
            <Link href="/actividades" transitionTypes={VOLVER} className={cn("pulsable", s.volver, styles.volver)}>
              <Icon name="atras" className="size-5" aria-hidden />
              Actividades
            </Link>

            {/* El día, como antetítulo sobre el cielo: el titular es el nombre
                de la sesión, en el héroe (B-23: dos titulares casi iguales
                competían, el día a 32 y la sesión a 28). */}
            <p className={s.fecha}>{tituloDelDia(dia, todayIso())}</p>

            <EntradaEscalonada className="flex flex-col gap-4">
              {/* La cabeza: el héroe y, a su lado en el iPad, lo que lo
                  acompaña (`.cabeza` en `pantalla.module.css`). */}
              <div className={s.cabeza}>
                {/* EL HÉROE — la misma actividad que su ficha en la lista
                    (`activity-card.tsx`): la disciplina en su color, el título,
                    las cifras principales SIEMPRE visibles (no dependen de la
                    pestaña) y, si hay GPS, la ruta al pie. */}
                <Compartido nombre={`actividad-${activity.id}`}>
                  {/* `concentrica` con el relleno de las demás tarjetas (16 → 20):
                      el mismo borde de texto que «Lo que tocaba», y el mapa toma
                      su radio interior (B-23, B-26). */}
                  <section className={cn("vidrio concentrica", s.heroe)} data-disciplina={cfg.discipline ?? undefined}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span className={cn(s.disciplina, sportColor)}>
                        <SportIcon discipline={cfg.discipline} className="size-5 shrink-0" aria-hidden />
                        {disciplinaMeta && <span className="truncate">{disciplinaMeta.label}</span>}
                      </span>
                      {/* El chip solo sale si el tipo aporta algo («Trail», «Gravel»). */}
                      {tipo && <Badge tone="neutral">{tipo}</Badge>}
                      {activity.trainer && (
                        <Badge tone="neutral">
                          <Home className="size-3" aria-hidden /> Indoor
                        </Badge>
                      )}
                      {activity.commute && (
                        <Badge tone="neutral">
                          <Briefcase className="size-3" aria-hidden /> Commute
                        </Badge>
                      )}
                      {cfg.discipline === "ciclismo" && activity.device_watts === false && (
                        <Badge tone="neutral">
                          <Icon name="potencia" className="size-3" aria-hidden /> Potencia estimada
                        </Badge>
                      )}
                    </div>
                    <h1 className={s.titulo}>{activity.name ?? sportLabel(activity.sport_type)}</h1>
                    <p className={s.meta}>
                      {!activity.sin_hora && <>{formatTimeShort(activity.start_date_local)} · </>}
                      {activity.device_name && <>{activity.device_name} · </>}
                      {/* «Vía TrainingPeaks» no se parte en dos líneas. */}
                      <span className="whitespace-nowrap">Vía {origen}</span>
                      {cfg.showSwimLengths && activity.pool_length && (
                        <> · Piscina {Math.round(activity.pool_length)}m</>
                      )}
                    </p>

                    {/* LAS CIFRAS — `CifrasClave grande` (components/ui/cifra-clave.tsx),
                        las grandes del boceto: una fila que salta de línea. */}
                    {cifrasDelHeroe.length > 0 && (
                      <CifrasClave sinMarco grande aria-label="Cifras principales" className={s.cifras}>
                        {cifrasDelHeroe.map((c) => (
                          <CifraClave key={c.etiqueta} etiqueta={c.etiqueta} valor={c.valor} />
                        ))}
                      </CifrasClave>
                    )}

                    {activity.description && <p className={s.descripcion}>{activity.description}</p>}

                    {/* EL MAPA — dentro del héroe, como el perfil en el de la
                        sesión planificada: visible siempre, fuera de las
                        pestañas. Sin GPS no hay traza y no sale nada (ni hueco). */}
                    {traza && <MapaDelRecorrido traza={traza} disciplina={cfg.discipline} className={s.mapa} />}
                    {origenDeSegmento && (
                      <div className="mt-3 flex justify-end">
                        <Link
                          href={`/rutas/segmentos/nuevo?actividad=${origenDeSegmento}`}
                          transitionTypes={IR_AL_DETALLE}
                          className={buttonClassName({ variant: "outline", size: "sm" })}
                        >
                          <Flag className="size-4" aria-hidden />
                          Crear segmento
                        </Link>
                      </div>
                    )}
                  </section>
                </Compartido>

                <div className={s.lado}>
                  {/* Las pestañas (solo por debajo de 1024px): el selector común,
                      justo bajo el héroe para que no salte al cambiar. */}
                  {availableTabs.length > 1 && (
                    <div className="sticky top-2 z-10 lg:hidden" data-solo-movil>
                      <SelectorSegmentadoDeEnlaces
                        etiqueta="Secciones de la actividad"
                        valor={activeTab}
                        opciones={availableTabs.map((k) => ({
                          id: k,
                          etiqueta: k === "recorrido" && cfg.showSwimLengths ? "Largos" : TAB_LABELS[k],
                          href: tabHref(k),
                        }))}
                      />
                    </div>
                  )}

                  {/* LO QUE TOCABA — si casó con una sesión del plan: su nombre, lo
                      prescrito frente a lo hecho y el enlace al detalle del día.
                      Pestaña «Resumen». */}
                  {plan && (
                    <section className={cn("vidrio relleno-tarjeta", tabClass("resumen"))}>
                      <div className={s.rotuloFila}>
                        <h2 className="rotulo">Lo que tocaba</h2>
                        <Link
                          href={hrefDeLaFicha(plan.scheduled_date, { sesion: plan.id })}
                          transitionTypes={IR_AL_DETALLE}
                          className={buttonClassName({ variant: "tertiary", size: "sm", className: "-my-3 gap-0.5 px-0" })}
                        >
                          Ver la sesión
                          <ChevronRight className="size-4 text-[color:var(--color-fg-subtle)]" aria-hidden />
                        </Link>
                      </div>
                      <p className={cn(s.planNombre, cifrasDelPlan.length > 0 && "mb-2")}>{tituloConTipo(plan.title, plan.tipo)}</p>
                      {cifrasDelPlan.length > 0 && (
                        <CifrasClave sinMarco compacta aria-label="Lo que tocaba" className="-mx-2.5 -mb-2">
                          {cifrasDelPlan.map((c) => (
                            <CifraClave key={c.etiqueta} etiqueta={c.etiqueta} valor={c.valor} detalle={c.detalle} />
                          ))}
                        </CifrasClave>
                      )}
                    </section>
                  )}

                  {/* Las demás cifras, en la pestaña «Resumen», agrupadas por lo que
                      miden —la marcha, el cuerpo (pulso y cadencia) y la potencia—,
                      cada grupo en su vidrio. Cada grupo crece en proporción a sus
                      cifras (`flex: n 1 n·150px`), así que las celdas de grupos
                      vecinos miden lo mismo y los grupos se reparten las filas solos.
                      La visibilidad de la pestaña va en el envoltorio y nunca en una
                      celda: `tabClass` mete `block`/`hidden`. */}
                  {gruposSecundarios.length > 0 && (
                    <div className={tabClass("resumen")}>
                      <div className="flex flex-wrap gap-4">
                        {gruposSecundarios.map((grupo) => (
                          <section
                            key={grupo.nombre}
                            className="vidrio relleno-tarjeta"
                            style={{ flex: `${grupo.cifras.length} 1 ${grupo.cifras.length * 150}px` }}
                          >
                            <h2 className="rotulo">{grupo.nombre}</h2>
                            {/* -2.5 = el relleno de la celda compacta: la cifra cae al
                                borde del rótulo (B-23: 31 frente a 33). */}
                            <CifrasClave sinMarco enFila compacta aria-label={grupo.nombre} className="-mx-2.5 -mb-2">
                              {grupo.cifras.map((c) => (
                                <CifraClave key={c.etiqueta} etiqueta={c.etiqueta} valor={c.valor} />
                              ))}
                            </CifrasClave>
                          </section>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Lo que TrainingPeaks aporta además de las cifras: RPE, sensación y
                      comentarios (si los hay), y, si la sesión solo llega por allí, el
                      aviso de por qué no hay hora ni gráficas. Pestaña «Resumen». */}
                  {activity.sin_hora && (
                    <div className={tabClass("resumen")}>
                      <AvisoSoloTrainingPeaks />
                    </div>
                  )}
                  {hayNotasDeTrainingPeaks(notasTp) && (
                    <div className={tabClass("resumen")}>
                      <NotasDeTrainingPeaksCard notas={notasTp} />
                    </div>
                  )}
                </div>
              </div>

              {/* EL RECORRIDO → pestaña «Recorrido» («Largos» en natación): los
                  segmentos por los que pasó y las subidas que se le proponen
                  (`SegmentosDeLaActividad`), y altitud, clima, marcas,
                  parciales, vueltas y largos, cada uno en su vidrio; lo que no
                  hay no sale. La visibilidad de la pestaña, en el envoltorio;
                  la maqueta, dentro. */}
              {hasRecorridoTab && (
                <div className={tabClass("recorrido")}>
                  <div className="flex flex-col gap-4">
                    {haySegmentos && origenDeSegmento && <SegmentosDeLaActividad actividadId={origenDeSegmento} datos={deSegmentos} />}
                    <DetalleDelRecorrido datos={datos} disciplina={cfg.discipline} />
                  </div>
                </div>
              )}

              {/* Zonas (FC + potencia) → pestaña «Zonas».

                  EL `lg:grid` VA DESPUÉS DE `tabClass` A PROPÓSITO: `cn` es
                  `twMerge` y ante dos utilidades de `display` con el MISMO
                  prefijo se queda con la última. Poniendo el `lg:grid` detrás,
                  gana él sobre el `lg:block`; y como lleva prefijo, el teléfono
                  no se entera. */}
              {(detail?.hr_zone_buckets?.length || detail?.power_zone_buckets?.length) && (
                <div className={cn("grid-cols-1 gap-4", tabClass("zonas"), "lg:grid lg:grid-cols-2")}>
                  {detail.hr_zone_buckets && detail.hr_zone_buckets.length > 0 && (
                    <section className="vidrio relleno-tarjeta mb-4 lg:mb-0">
                      <ZoneBars buckets={detail.hr_zone_buckets} kind="hr" title="Tiempo en zonas de FC" />
                    </section>
                  )}
                  {cfg.showPower && detail.power_zone_buckets && detail.power_zone_buckets.length > 0 && (
                    <section className="vidrio relleno-tarjeta">
                      <ZoneBars buckets={detail.power_zone_buckets} kind="power" title="Tiempo en zonas de potencia" />
                    </section>
                  )}
                </div>
              )}

              {/* GRÁFICA DE SERIES + INTERVALOS DETECTADOS → pestaña «Zonas».
                  La cinta de cumplimiento va DENTRO de la tarjeta de la gráfica
                  —describe el mismo eje de tiempo—; el porqué del umbral de
                  contenedor, en `.parejaSerie`. */}
              {detail?.streams && (
                <div className={cn(tabClass("zonas"), styles.consulta)}>
                  <div className={styles.parejaSerie}>
                    <StreamsChart
                      streams={detail.streams}
                      overlay={overlay.length > 0 ? overlay : undefined}
                      discipline={cfg.discipline}
                      markers={intervalMarkers.length > 0 ? intervalMarkers : undefined}
                      pie={
                        overlay.length > 0 ? (
                          <ComplianceRibbon overlay={overlay} streams={detail.streams} discipline={cfg.discipline} />
                        ) : undefined
                      }
                    />
                    {autoIntervals.length > 0 && (
                      <div className="mt-4">
                        <AutoIntervalsList intervals={autoIntervals} discipline={cfg.discipline} />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </EntradaEscalonada>

            {/* ACCIONES DE PANTALLA — últimas en el DOM: en el teléfono el
                pulgar llega al final del documento; en escritorio la rejilla de
                `.documento` las sube arriba a la derecha sin moverlas del DOM. */}
            <div className={cn("mt-4 flex flex-wrap items-center gap-2 lg:mt-0", styles.acciones)}>
              {intervalsUrl && (
                <a
                  href={intervalsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClassName({ variant: "outline", size: "sm" })}
                >
                  Ver en intervals.icu
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              )}
            </div>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Actividad" };
