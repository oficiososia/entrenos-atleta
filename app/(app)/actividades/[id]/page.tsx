import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Briefcase, ExternalLink, Home } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { CifraClave, CifrasClave } from "@/components/ui/cifra-clave";

import { cn } from "@/lib/utils";

import { createClient } from "@/lib/supabase/server";
import { sportLabel } from "@/lib/actividades/discipline";
import { getSportConfig } from "@/lib/actividades/discipline-config";
import {
  cadenceLabel,
  formatCadence,
  formatCalories,
  formatDateLong,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  formatSpeed,
  formatTimeShort,
  intensityLabel,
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
import { getIcuToken } from "@/lib/intervals-icu/rpc";
import {
  isValidStructure,
  type WorkoutStructure,
} from "@/lib/workouts/structure";
import { DetalleDelRecorrido, hayDetalleDelRecorrido } from "@/components/actividades/detalle-del-recorrido";
import { tipoSiAporta } from "@/lib/actividades/tipo-si-aporta";
import { MapaDelRecorrido } from "@/components/actividades/mapa-del-recorrido";
import {
  AvisoSoloTrainingPeaks,
  hayNotasDeTrainingPeaks,
  NotasDeTrainingPeaksCard,
} from "@/components/actividades/trainingpeaks-notas";
import type { ZoneBucket } from "@/lib/actividades/zones";
import { Page } from "@/components/layout/layouts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SportIcon, SPORT_COLOR } from "@/components/icons/sport";

import styles from "@/components/actividades/actividades.module.css";
import { Compartido, Pantalla, VOLVER } from "@/components/layout/transiciones";

/**
 * LA ACTIVIDAD, de cualquier fuente (`lib/actividades`): la de intervals.icu
 * con lo que aporte su gemela de TrainingPeaks, o la que solo llega por
 * TrainingPeaks (`sin_hora`), que trae el resumen y lo que el atleta anotó,
 * pero ni hora ni streams.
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
 * Devuelve si se trajo algo.
 */
async function traerDetalleQueFalta(a: ActivityFull, athleteId: string): Promise<boolean> {
  if (a.intervals_id) {
    const token = await getIcuToken(athleteId);
    if (!token) return false;
    const r = await traerDetalleIcu({
      supabase: await createClient(),
      icuActivityId: a.intervals_id,
      credential: { kind: "athlete-token", accessToken: token },
    });
    return r.ok;
  }
  return false;
}

/**
 * Carga la `WorkoutStructure` del entreno emparejado con esta actividad
 * (vía `matched_assignment_id` de su fuente → `workout_assignments.workout_id`
 * → `workouts.structure`). Devuelve null si no hay match o la estructura no es
 * válida.
 *
 * Consulta dedicada para no acoplar este page a `lib/athlete/queries.ts` (que
 * está siendo refactorizado en paralelo).
 */
async function fetchMatchedStructure(
  matchedAssignmentId: string | null,
): Promise<WorkoutStructure | null> {
  if (!matchedAssignmentId) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_assignments")
    .select("workouts ( structure )")
    .eq("id", matchedAssignmentId)
    .maybeSingle();
  // Accesorio: sin estructura la pantalla solo deja de comparar con lo
  // prescrito. Se registra y se sigue.
  if (error) {
    console.warn("[actividad] estructura emparejada", error);
    return null;
  }
  const structure = (data as { workouts: { structure: unknown } | null } | null)
    ?.workouts?.structure;
  return isValidStructure(structure) ? (structure as WorkoutStructure) : null;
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
  // Sin hora, `start_date_local` es la medianoche UTC del día: formateada en la
  // zona del servidor podría caer en el día anterior. Se pide el mediodía del
  // mismo día, que cae en él en cualquier zona.
  const fechaParaMostrar = activity.sin_hora
    ? `${activity.start_date_local.slice(0, 10)}T12:00:00`
    : activity.start_date_local;
  const notasTp = {
    rpe: activity.rpe,
    sensacion: activity.sensacion,
    comentarioAtleta: activity.comentario_atleta,
    comentarioEntrenador: activity.comentario_entrenador,
  };

  // Overlay del plan: aplanamos la `WorkoutStructure` del entreno emparejado
  // y la estiramos a la duración real de la actividad para pintarla sobre los
  // streams. Si no hay match o estructura, no se pinta nada.
  // (Va después porque depende de `activity.matched_assignment_id`.)
  const matchedStructure = await fetchMatchedStructure(
    activity.matched_assignment_id,
  );
  const overlay: OverlaySpan[] =
    matchedStructure && cfg.discipline && activity.moving_time_s
      ? buildOverlay(matchedStructure, activity.moving_time_s, cfg.discipline)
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
  const gruposSecundarios = [
    { nombre: "Tiempo y velocidad", cifras: marcha },
    { nombre: "Pulso y cadencia", cifras: cuerpo },
    { nombre: "Potencia", cifras: potencia },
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
  const hasRecorridoTab = hayDetalleDelRecorrido(datos);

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

  return (
    /* `<Page>` sustituye al `mx-auto w-full max-w-3xl px-4 py-6` de siempre, y
     * `.documento` es la rejilla que convierte lo que había —un documento
     * apilado en 736px— en una pantalla de escritorio. El porqué de cada clase
     * de `actividades.module.css` está escrito allí; aquí solo van las decisiones
     * que son de ESTA pantalla y no del CSS.
     *
     * LA DECISIÓN DE FONDO: las pestañas siguen apagadas en escritorio
     * ────────────────────────────────────────────────────────────────
     * Se ha mantenido lo que `tabClass` ya hacía (`lg:block` a todas las
     * secciones, `lg:hidden` a la barra de pestañas) y no porque estuviera bien
     * —el diagnóstico era exacto: el monitor recibía MENOS estructura que el
     * teléfono— sino porque el defecto no eran las pestañas apagadas, era que
     * al apagarlas no se ponía nada en su lugar. Quien abre el detalle de un
     * entreno en un monitor viene a verlo entero y a comparar la gráfica con
     * los intervalos y con las zonas; y cada pestaña de aquí es una
     * navegación de servidor con `?tab=`, o sea que en escritorio esconder
     * contenido cuesta un viaje de ida y vuelta a cambio de nada.
     *
     * Lo que sí cambia es que el documento deja de ser una columna: filas que
     * emparejan lo que se explica junto —las dos zonas, la gráfica con sus
     * intervalos— y las cifras en bloques que se reparten el ancho (ver
     * «LAS CIFRAS» más abajo).
     */
    <Pantalla>
      <Page>
        <div className={styles.documento}>
          <Link
            href="/actividades"
            transitionTypes={VOLVER}
            // 44 de alto (medía 61×20) sin moverse de sitio: los márgenes
            // negativos devuelven lo que crece la caja (12 arriba y 12 abajo:
            // `mb-1` + 12 = el `mb-4` de antes) y `-ml-2` lo que crece a la
            // izquierda. Como el «‹ Calendario» del detalle del día.
            className={cn(
              "-mt-3 mb-1 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] pr-3 pl-2 text-sm text-[color:var(--color-fg-muted)] pulsable hover:text-[color:var(--color-fg)]",
              styles.volver,
            )}
          >
            <Icon name="atras" className="size-4" aria-hidden />
            Volver
          </Link>

          {/* Cabecera */}
          {/* La misma actividad que su tarjeta en la lista (`activity-card.tsx`). */}
          <Compartido nombre={`actividad-${activity.id}`}>
            <Card className="mb-6 p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div
                  className="flex size-10 shrink-0 items-center justify-center"
                >
                  <SportIcon
                    discipline={cfg.discipline}
                    className={`size-7 ${sportColor}`}
                    aria-hidden
                  />
                </div>
                <div className="flex flex-1 flex-col">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* La disciplina la dicen el icono y el nombre: el chip solo
                        sale si el tipo aporta algo («Trail», «Gravel»). */}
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
                    {cfg.discipline === "ciclismo" &&
                      activity.device_watts === false && (
                        <Badge
                          tone="neutral"
                          title="Potencia estimada sin medidor real"
                        >
                          <Icon name="potencia" className="size-3" aria-hidden /> Potencia estimada
                        </Badge>
                      )}
                  </div>
                  <h1 className="mt-1.5 text-xl font-bold tracking-tight text-[color:var(--color-fg)] sm:text-2xl">
                    {activity.name ?? sportLabel(activity.sport_type)}
                  </h1>
                  <p className="text-xs text-[color:var(--color-fg-muted)]">
                    {formatDateLong(fechaParaMostrar)}
                    {!activity.sin_hora && <> · {formatTimeShort(activity.start_date_local)}</>}
                    {activity.device_name && <> · {activity.device_name}</>}
                    {/* «Vía TrainingPeaks» no se parte en dos líneas. */}
                    {" · "}
                    <span className="whitespace-nowrap">Vía {origen}</span>
                    {cfg.showSwimLengths && activity.pool_length && (
                      <> · Piscina {Math.round(activity.pool_length)}m</>
                    )}
                  </p>
                </div>
              </div>
              {activity.description && (
                /* `medidaDesc` acota la línea a 60ch en escritorio: es el único
                   texto seguido de la pantalla y sin tope se lleva los 1376px del
                   lienzo, ~215 caracteres por línea contra los 90 que fija el
                   contrato. */
                <p
                  className={cn(
                    "mt-4 whitespace-pre-wrap rounded-md bg-[color:var(--color-surface-2)] px-3 py-2 text-sm text-[color:var(--color-fg-muted)]",
                    styles.medidaDesc,
                  )}
                >
                  {activity.description}
                </p>
              )}
            </Card>
          </Compartido>

          {/* EL MAPA — lo primero tras la cabecera, como en intervals.icu: fuera
              de las pestañas, visible siempre. Sin GPS no hay traza y no sale
              nada (ni hueco). */}
          {traza && (
            <MapaDelRecorrido traza={traza} disciplina={cfg.discipline} className="mb-6" />
          )}

          {/* Tabs (solo mobile / < lg).

              El `-mx-6 px-6` de tablet no es simetría por gusto: la barra se
              sangra en negativo para llegar a los bordes del lienzo, y el lienzo
              dejó de tener 16px de relleno a partir de 640 —`<Page>` pone 24—, así
              que con el `-mx-4` de siempre se quedaba 8px corta por cada lado y la
              línea inferior no llegaba al borde. */}
          {availableTabs.length > 1 && (
            <nav
              className="sticky top-0 z-10 mb-4 -mx-4 border-b border-[color:var(--color-border)] bg-[color:var(--color-bg)]/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden"
              aria-label="Secciones de la actividad"
            >
              <div className="flex gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                {availableTabs.map((k) => {
                  const isActive = k === activeTab;
                  return (
                    <Link
                      key={k}
                      href={tabHref(k)}
                      scroll={false}
                      prefetch={false}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "shrink-0 whitespace-nowrap px-3 py-2 text-sm pulsable border-b-2",
                        isActive
                          ? "border-[color:var(--color-brand)] font-medium text-[color:var(--color-fg)]"
                          : "border-transparent text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
                      )}
                    >
                      {k === "recorrido" && cfg.showSwimLengths ? "Largos" : TAB_LABELS[k]}
                    </Link>
                  );
                })}
              </div>
            </nav>
          )}

          {/* LAS CIFRAS — `CifrasClave` (components/ui/cifra-clave.tsx), el
              bloque de la marca: etiqueta arriba, valor grande con su unidad en
              pequeño y separadores de 1 px, sin tarjetas sueltas ni iconos.

              Arriba las cuatro principales, SIEMPRE visibles (no dependen de la
              pestaña): 2×2 en el teléfono, en fila desde 640. Debajo, en la
              pestaña «Resumen», las demás agrupadas por lo que miden —la marcha,
              el cuerpo (pulso y cadencia) y la potencia— y a 20 px, un escalón
              por debajo de las principales. Cada grupo crece en proporción a
              sus cifras (`flex: n 1 n·150px`), así que las celdas de grupos
              vecinos miden lo mismo y los grupos se reparten las filas solos.

              La visibilidad de la pestaña va en un envoltorio y nunca en una
              celda: `tabClass` mete `block`/`hidden`, y el bloque cuenta sus
              celdas con CSS para no dejar huecos. */}
          <div className="mb-6 flex flex-wrap gap-3">
            <CifrasClave enFila aria-label="Cifras principales" className="basis-full">
              <CifraClave etiqueta="Distancia" valor={formatDistance(activity.distance_m, cfg.discipline)} />
              <CifraClave etiqueta="Tiempo móvil" valor={formatDuration(activity.moving_time_s)} />
              <CifraClave
                etiqueta={intensityLabel(cfg.discipline)}
                valor={formatIntensity(activity.average_speed_ms, cfg.discipline)}
              />
              {cfg.showElevation ? (
                <CifraClave etiqueta="Desnivel +" valor={formatElevation(activity.total_elevation_gain)} />
              ) : cfg.showSwimLengths ? (
                <CifraClave etiqueta="Largos" valor={lengthsCount != null ? String(lengthsCount) : "—"} />
              ) : (
                <CifraClave etiqueta="Calorías" valor={formatCalories(activity.calories)} />
              )}
            </CifrasClave>

            {gruposSecundarios.map((grupo) => (
              <div
                key={grupo.nombre}
                className={tabClass("resumen")}
                style={{ flex: `${grupo.cifras.length} 1 ${grupo.cifras.length * 150}px` }}
              >
                <CifrasClave enFila compacta aria-label={grupo.nombre}>
                  {grupo.cifras.map((c) => (
                    <CifraClave key={c.etiqueta} etiqueta={c.etiqueta} valor={c.valor} />
                  ))}
                </CifrasClave>
              </div>
            ))}
          </div>

          {/* Lo que TrainingPeaks aporta además de las cifras: RPE, sensación y
              comentarios (si los hay), y, si la sesión solo llega por allí, el
              aviso de por qué no hay hora ni gráficas. Pestaña «Resumen». */}
          {activity.sin_hora && (
            <div className={cn("mb-6", tabClass("resumen"))}>
              <AvisoSoloTrainingPeaks />
            </div>
          )}
          {hayNotasDeTrainingPeaks(notasTp) && (
            <div className={cn("mb-6", tabClass("resumen"))}>
              <NotasDeTrainingPeaksCard notas={notasTp} />
            </div>
          )}

          {/* EL RECORRIDO → tab «Recorrido» («Largos» en natación): altitud,
              clima, marcas, parciales, vueltas y largos; lo que no hay no sale.
              El mapa no: va arriba, fuera de las pestañas. */}
          {hasRecorridoTab && (
            <div className={cn("mb-6", tabClass("recorrido"))}>
              <DetalleDelRecorrido datos={datos} disciplina={cfg.discipline} />
            </div>
          )}

          {/* Zonas (FC + potencia) → tab "Zonas".

              EL `lg:grid` VA DESPUÉS DE `tabClass` A PROPÓSITO: `cn` es `twMerge`
              y ante dos utilidades de `display` con el MISMO prefijo se queda con
              la última. Con un `grid` sin prefijo, el `block`/`hidden` de la
              pestaña lo pisaría y las dos tarjetas no llegarían a repartirse en
              dos columnas en escritorio. Poniendo el `lg:grid` detrás, gana él
              sobre el `lg:block`; y como lleva prefijo, el teléfono no se entera
              de nada. */}
          {(detail?.hr_zone_buckets?.length ||
            detail?.power_zone_buckets?.length) && (
            <div
              className={cn(
                "mb-6 grid-cols-1 gap-3",
                tabClass("zonas"),
                "lg:grid lg:grid-cols-2",
              )}
            >
              {detail.hr_zone_buckets && detail.hr_zone_buckets.length > 0 && (
                <ZoneBars
                  buckets={detail.hr_zone_buckets}
                  kind="hr"
                  title="Tiempo en zonas de FC"
                />
              )}
              {cfg.showPower &&
                detail.power_zone_buckets &&
                detail.power_zone_buckets.length > 0 && (
                  <ZoneBars
                    buckets={detail.power_zone_buckets}
                    kind="power"
                    title="Tiempo en zonas de potencia"
                  />
                )}
            </div>
          )}

          {/* GRÁFICA DE SERIES + INTERVALOS DETECTADOS → tab "Zonas".

              Es la fila donde la regla del techo de 760px deja de ser una
              limitación y pasa a ser una maqueta: la gráfica no puede crecer (SVG
              de viewBox 720 sin `ResizeObserver`; soltada a 1400px pasa de 224 a
              451px de alto con la fuente del eje a 25px), así que en un lienzo de
              1136-1376px sobraba un tercio de fila. Ese tercio es exactamente
              donde cabe la lista de intervalos que la propia gráfica marca con sus
              `markers`: se leen juntas o no se leen.

              El umbral es de CONTENEDOR y no de ventana, y el porqué está en
              `.parejaSerie`. La cinta de cumplimiento va DENTRO de la celda de la
              gráfica —describe el mismo eje de tiempo, no puede acabar en otra
              columna—; de ahí el div que las agrupa. */}
          {detail?.streams && (
            <div className={cn("mb-6", tabClass("zonas"), styles.consulta)}>
              <div className={styles.parejaSerie}>
                <div>
                  <StreamsChart
                    streams={detail.streams}
                    overlay={overlay.length > 0 ? overlay : undefined}
                    discipline={cfg.discipline}
                    markers={
                      intervalMarkers.length > 0 ? intervalMarkers : undefined
                    }
                  />
                  {overlay.length > 0 && (
                    <ComplianceRibbon
                      overlay={overlay}
                      streams={detail.streams}
                      discipline={cfg.discipline}
                    />
                  )}
                </div>
                {autoIntervals.length > 0 && (
                  <div className="mt-3">
                    <AutoIntervalsList
                      intervals={autoIntervals}
                      discipline={cfg.discipline}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ACCIONES DE PANTALLA — últimas en el DOM, arriba a la derecha en
              escritorio.

              En el teléfono este es su sitio: el pulgar llega al final del
              documento y ahí están. En un monitor el final del documento está
              detrás de una gráfica y tres tablas, o sea en ninguna parte. La
              cabecera pegada del shell no tiene API para acciones de pantalla
              —hueco conocido, PRIMITIVAS §4— y no se inventa una; la rejilla de
              `.documento` las coloca en la primera fila sin moverlas del DOM, que
              además deja el orden de tabulación donde estaba. */}
          <div
            className={cn(
              "flex flex-wrap items-center gap-2",
              styles.acciones,
            )}
          >
            {intervalsUrl && (
              <a
                href={intervalsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-[color:var(--color-border)] px-6 text-base font-medium text-[color:var(--color-fg)] pulsable hover:bg-[color:var(--color-surface-2)]"
              >
                Ver en intervals.icu
                <ExternalLink className="size-4" aria-hidden />
              </a>
            )}
          </div>
        </div>
      </Page>
    </Pantalla>
  );
}
