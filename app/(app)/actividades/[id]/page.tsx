import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { FichaDeLaActividad, Seccion, type ChipDeEstado, type DatosDeLaFicha } from "@/components/actividades/ficha/ficha";
import { TusMejores } from "@/components/actividades/ficha/mejores";
import { ElTiempoQueHizo } from "@/components/actividades/ficha/tiempo";
import { VueltasDeLaFicha, type FilaDeVuelta } from "@/components/actividades/ficha/vueltas";
import type { FilaDeZona } from "@/components/actividades/ficha/zonas";
import fichaCss from "@/components/actividades/ficha/ficha.module.css";
import { Pantalla } from "@/components/layout/transiciones";
import { SegmentosDeLaActividad } from "@/components/segmentos/segmentos-de-la-actividad";
import { leerAplausosDeLaFicha } from "@/lib/actividades/aplausos-de-la-ficha";
import { leerDetalleCompleto } from "@/lib/actividades/detalle-queries";
import { sportLabel } from "@/lib/actividades/discipline";
import { getSportConfig } from "@/lib/actividades/discipline-config";
import { leerDuenoDeLaActividad } from "@/lib/actividades/dueno";
import {
  cifrasDeLaFicha,
  filasDelPlan,
  horaCorta,
  fraseDelRpe,
  motivoSinRecorrido,
  origenDeLaFicha,
  reducirSeries,
  repeticionesDeLaFicha,
  tiempoEnZona,
} from "@/lib/actividades/ficha";
import {
  formatDistance,
  formatIntensity,
  formatTimePrecise,
  formatTimeShort,
  intensityLabel,
  SIN_DATO,
} from "@/lib/actividades/format";
import { esIdIntervals, esIdTp, etiquetaOrigen, type Actividad } from "@/lib/actividades/fusion";
import { detectIntervals } from "@/lib/actividades/intervals-detect";
import { largosTotales } from "@/lib/actividades/largos";
import { leerRecordsGuardados, marcasDeLaFicha } from "@/lib/actividades/marcas-de-la-ficha";
import { hrefDeLaFicha } from "@/lib/detalle-sesion/enlace";
import { leerActividad } from "@/lib/actividades/leer";
import { buildOverlay } from "@/lib/actividades/overlay";
import type { Tramo } from "@/lib/actividades/parciales";
import type { ZoneBucket } from "@/lib/actividades/zones";
import { todayIso } from "@/lib/athlete/agenda";
import { leerNotasDeLasSesiones } from "@/lib/athlete/nota-del-entrenador-queries";
import { fetchMyAssignments, type AthleteAssignment, type AthleteFeeling } from "@/lib/athlete/queries";
import { tituloDelDia } from "@/lib/athlete/vista-del-calendario";
import { requireAthlete } from "@/lib/auth";
import { leerUmbralesDeLaFicha } from "@/lib/actividades/umbrales-de-la-ficha";
import { objetivoDe, SIN_UMBRALES } from "@/lib/descargar-al-reloj/objetivos";
import { bucketToZone, zoneColor, zoneTextColor, type DisciplineCode } from "@/lib/design/tokens";
import { formatPaceValue } from "@/lib/format";
import { traerDetalleIcu } from "@/lib/intervals-icu/detalle";
import { getIcuToken } from "@/lib/intervals-icu/rpc";
import { detectarAlLlegar } from "@/lib/segmentos/al-llegar";
import { leerSegmentosDeLaSesion } from "@/lib/segmentos/segmentos-queries";
import { createClient } from "@/lib/supabase/server";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";

/**
 * LA FICHA DE UNA ACTIVIDAD HECHA (dirección A · Ficha, 23-dic-2026), de
 * cualquier fuente (`lib/actividades`): la de intervals.icu con lo que aporte
 * su gemela de TrainingPeaks, la subida a mano (`NEXO_FIT`) o la que solo
 * llega por TrainingPeaks (`sin_hora`: el resumen y lo que el atleta anotó).
 *
 * Esta página LEE y da forma; pinta `components/actividades/ficha`.
 *
 *  · PRIMERO, de quién es (`leerDuenoDeLaActividad`). Solo se carga si es de
 *    quien la abre. De otra persona es un 404 y no se lee nada más.
 *  · Después, lo mismo que leía la página anterior y ni una lectura más de
 *    series: la actividad con su detalle, la sesión del plan de ese día, los
 *    umbrales y lo reconstruido. Nada del histórico del atleta.
 *  · Las series viajan al navegador reducidas a 360 puntos (`reducirSeries`).
 */
const TODO_EL_DETALLE = ["hr_zone_buckets", "power_zone_buckets", "pace_zone_times", "streams", "laps"] as const;

interface DetalleGuardado {
  hr_zone_buckets: ZoneBucket[] | null;
  power_zone_buckets: ZoneBucket[] | null;
  streams: Parameters<typeof reducirSeries>[0];
  laps: unknown[] | null;
}

/**
 * La actividad y su detalle, fundidos. Un fallo de consulta NO es «esta
 * actividad no existe»: lanzar lleva al `error.tsx` de (app), que ofrece
 * reintentar, en vez de a un 404.
 */
async function leer(id: string): Promise<Actividad | null> {
  const supabase = await createClient();
  const r = await leerActividad(supabase, id, { completa: true, detalle: TODO_EL_DETALLE });
  if (!r.ok) {
    console.error("[actividad] lectura", r.error);
    throw new Error("No hemos podido cargar esta actividad.");
  }
  return r.actividad;
}

/** El detalle, o `null` si ninguna fuente tiene NADA guardado todavía. */
function detalleDe(a: Actividad): DetalleGuardado | null {
  const d = a.detalle;
  if (!d) return null;
  const vacio = Object.values(d).every((v) => v == null || (Array.isArray(v) && v.length === 0));
  return vacio ? null : (d as unknown as DetalleGuardado);
}

/**
 * Sin detalle guardado, se pide a intervals.icu (con el permiso del atleta).
 * Con la serie llega su traza resumida, y con la traza recién guardada se
 * miden sus pasos por los segmentos del atleta (`detectarAlLlegar`). Nunca
 * tumba la página.
 */
async function traerDetalleQueFalta(a: Actividad, athleteId: string): Promise<boolean> {
  if (!a.intervals_id) return false;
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

/**
 * LO QUE TOCABA: la sesión del plan con la que casó esta actividad, leída como
 * la lee el detalle del día. `plan: null` si no casó con ninguna; `sesionesDelDia`
 * dice si ese día había alguna (la misma lectura: no cuesta otra).
 */
async function leerLoQueTocaba(actividadId: string, dia: string): Promise<{ plan: AthleteAssignment | null; sesionesDelDia: number }> {
  const delDia = (await fetchMyAssignments({ from: dia, to: dia })).filter((a) => a.scheduled_date === dia);
  return { plan: delDia.find((a) => a.actividades_emparejadas.some((m) => m.activity.id === actividadId)) ?? null, sesionesDelDia: delDia.length };
}

const SENSACION: Record<AthleteFeeling, string> = {
  very_bad: "Muy mal",
  bad: "Mal",
  normal: "Normal",
  good: "Bien",
  very_good: "Muy bien",
};

/** El estado frente al plan, en un chip con su palabra (nunca solo el color). */
function chipDelPlan(plan: AthleteAssignment | null): ChipDeEstado | null {
  switch (plan?.compliance?.kind) {
    case "ok":
      return { texto: "Cumplido", estado: "bien" };
    case "hecho":
      return { texto: "Hecho", estado: "bien" };
    case "partial":
      return { texto: "Parcial", estado: "aviso" };
    case "off":
      return { texto: "Fuera de rango", estado: "aviso" };
    default:
      return null;
  }
}

/** Una fila por zona, con su «Z4» y su tinta. `null` sin tiempo en ninguna. */
function filasDeZona(buckets: ZoneBucket[] | null | undefined): FilaDeZona[] | null {
  if (!buckets?.length) return null;
  const tiempos = buckets.map((b) => (typeof b.time === "number" && b.time > 0 ? b.time : 0));
  const total = tiempos.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  const max = Math.max(...tiempos);
  // Las zonas de arriba que no se pisaron no se listan (un rodaje suave no
  // enseña cuatro filas de «0 min»); las de en medio sí, para no saltarse letras.
  const ultima = tiempos.reduce((u, t, i) => (t >= 1 ? i : u), 0);
  return tiempos.slice(0, ultima + 1).map((t, i) => {
    const zona = bucketToZone(i, buckets.length);
    return {
      zona,
      tiempo: tiempoEnZona(t),
      ancho: Math.round((t / max) * 100),
      pct: Math.round((t / total) * 100),
      color: zoneColor(zona),
      tinta: zoneTextColor(zona),
    };
  });
}

/** Una cifra que no hay es `null` (la tabla deja el hueco y lo dice a quien no ve), no una raya. */
const sinRaya = (texto: string) => (texto === SIN_DATO ? null : texto);

function filasDeVuelta(tramos: Tramo[], nombre: (t: Tramo) => string, conPotencia: boolean, disciplina: DisciplineCode | null): FilaDeVuelta[] {
  return tramos.map((t) => ({
    n: t.n,
    nombre: nombre(t),
    tiempo: formatTimePrecise(t.tiempo_s),
    esfuerzo: conPotencia ? (t.vatios != null ? `${Math.round(t.vatios)} W` : null) : sinRaya(formatIntensity(t.velocidad_ms, disciplina)),
    pulso: t.fc != null ? String(Math.round(t.fc)) : null,
  }));
}

const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;

export default async function ActivityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Id canónico: el de intervals.icu (`i` + dígitos) o el de TrainingPeaks (`tp-<uuid>`).
  if (!esIdTp(id) && !esIdIntervals(id)) notFound();

  const athlete = await requireAthlete();
  const cabeceras = await headers();
  const volver = origenDeLaFicha(cabeceras.get("referer"), cabeceras.get("host"));
  const hoy = todayIso();

  // ── De quién es. Antes de cargar ninguna serie. ──
  const dueno = await leerDuenoDeLaActividad(await createClient(), id);
  if (!dueno.ok) throw new Error("No hemos podido cargar esta actividad.");
  if (!dueno.athleteId) notFound();

  // De otra persona: un 404, como el que ya da la base a quien no puede verla.
  // Quien además de atleta es entrenador SÍ pasa las políticas de la base con
  // las actividades de sus atletas: aquí tampoco las ve (las ve en la app del
  // entrenador), y de ellas no se lee nada más. La vista con lo que Grupo
  // comparte (`components/actividades/ficha/ajena.tsx`) queda sin ruta hasta
  // que haya una lectura pensada para compañeros de grupo.
  if (dueno.athleteId !== athlete.id) notFound();

  // ── Es suya: lo mismo que leía la página anterior. ──
  const primera = await leer(id);
  if (!primera) notFound();
  // Pedida por el id de TrainingPeaks de una sesión que también está en
  // intervals.icu: la actividad es UNA, con el id de intervals.icu.
  if (primera.id !== id) redirect(`/actividades/${primera.id}`);

  let activity: Actividad = primera;
  let detail = detalleDe(primera);
  // Sin detalle guardado: se pide a su fuente (camino excepcional) y se relee.
  if (!detail && (await traerDetalleQueFalta(activity, athlete.id))) {
    activity = (await leer(id)) ?? activity;
    detail = detalleDe(activity);
  }

  const cfg = getSportConfig(activity.sport_type);
  const disciplina = cfg.discipline;
  // El día, de los diez primeros caracteres de `start_date_local` (la fecha
  // local): sin hora es la medianoche UTC, y formatearla en la zona del
  // servidor podría caer en el día anterior.
  const dia = activity.start_date_local.slice(0, 10);
  const titulo = activity.name ?? sportLabel(activity.sport_type);

  const { plan, sesionesDelDia } = await leerLoQueTocaba(activity.id, dia);
  const overlay = plan?.structure && disciplina && activity.moving_time_s ? buildOverlay(plan.structure, activity.moving_time_s, disciplina) : [];

  // Los umbrales VIGENTES (los de sus zonas): con ellos se reconocen las
  // series. Si no se pueden leer, no se reconoce ninguna.
  const supabase = await createClient();
  const deSusZonas = await leerUmbralesDeLaFicha(
    supabase,
    athlete.id,
    typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0 ? athlete.body_weight_kg : null,
  );
  const physiology = deSusZonas?.umbrales ?? null;
  const intervalos = detail?.streams && physiology ? detectIntervals(detail.streams as Parameters<typeof detectIntervals>[0], disciplina, physiology) : [];

  // La «Z5» del plan, en SUS vatios: la misma cuenta que lleva el entreno al reloj.
  const paraElReloj = { ...SIN_UMBRALES, zonas: { ciclismo: deSusZonas?.zonas.find((z) => z.disciplineKind === "ciclismo")?.zones ?? [] }, ftpWatts: physiology?.ftpWatts ?? null };
  const vatiosDeLaZona = (zona: string) => {
    const o = objetivoDe({ zone: zona }, "ciclismo", paraElReloj);
    return o.tipo === "potencia" ? { min: o.bajoW, max: o.altoW } : null;
  };

  // Lo reconstruido de la serie (mapa, altitud, parciales, vueltas, largos,
  // marcas y clima): de sus streams o de lo guardado de su .FIT.
  const datos = await leerDetalleCompleto(supabase, activity);
  const reconstruido = datos.detalle;
  const traza = reconstruido?.traza ?? null;
  const largos = cfg.showSwimLengths ? largosTotales(activity.distance_m, activity.pool_length ?? reconstruido?.piscina_m) : null;

  // «Mis segmentos» de esta salida: solo con su traza guardada. SOLO SE LEE.
  const deSegmentos = traza ? await leerSegmentosDeLaSesion(activity) : null;
  const origenDeSegmento = deSegmentos?.actividadId ?? null;
  const haySegmentos = !!deSegmentos && (deSegmentos.pasos === null || deSegmentos.pasos.length > 0 || deSegmentos.subidas.length > 0);

  // ── Las series, reducidas. Sin ellas no hay gráficas (ni se inventan). ──
  const series = reducirSeries(detail?.streams);
  const conPotencia = cfg.showPower && !!series?.potencia;

  // ── Zonas ──
  const zonasDePulso = filasDeZona(detail?.hr_zone_buckets);
  const zonasDePotencia = cfg.showPower ? filasDeZona(detail?.power_zone_buckets) : null;

  // ── Vueltas: las del reloj; si no las hay, los parciales. ──
  let vueltas: DatosDeLaFicha["vueltas"] = null;
  const tramosDeVuelta = reconstruido?.vueltas && reconstruido.vueltas.length > 1 ? reconstruido.vueltas : null;
  const parciales = reconstruido?.parciales && reconstruido.parciales.tramos.length > 1 ? reconstruido.parciales : null;
  if (tramosDeVuelta) {
    vueltas = {
      titulo: "Vueltas",
      filas: filasDeVuelta(tramosDeVuelta, (t) => `Vuelta ${t.n}`, conPotencia, disciplina),
      columna: conPotencia ? "Potencia" : intensityLabel(disciplina),
      conPulso: tramosDeVuelta.some((t) => t.fc != null),
    };
  } else if (parciales) {
    const km = parciales.cada_m / 1000;
    vueltas = {
      titulo: km === 1 ? "Parciales por km" : `Parciales cada ${km} km`,
      filas: filasDeVuelta(parciales.tramos, (t) => `Km ${(Math.round(t.n * km * 10) / 10).toLocaleString("es-ES")}`, conPotencia, disciplina),
      columna: conPotencia ? "Potencia" : intensityLabel(disciplina),
      conPulso: parciales.tramos.some((t) => t.fc != null),
    };
  }

  // ── Cómo te ha ido: lo de Nexo (en la sesión del plan) o lo de TrainingPeaks. ──
  let sensaciones: DatosDeLaFicha["sensaciones"] = null;
  if (plan && (plan.athlete_rpe != null || plan.athlete_feeling != null || plan.athlete_feedback)) {
    sensaciones = {
      rpe: plan.athlete_rpe,
      frase: plan.athlete_rpe != null ? fraseDelRpe(plan.athlete_rpe) : plan.athlete_feeling ? `Sensación: ${SENSACION[plan.athlete_feeling].toLowerCase()}` : null,
      nota: plan.athlete_feedback,
      deDonde: plan.athlete_rpe != null && plan.athlete_feeling ? `Sensación: ${SENSACION[plan.athlete_feeling].toLowerCase()}` : null,
    };
  } else if (activity.rpe != null || activity.sensacion != null || activity.comentario_atleta) {
    sensaciones = {
      rpe: activity.rpe,
      frase: activity.rpe != null ? fraseDelRpe(activity.rpe) : activity.sensacion != null ? `Sensación: ${activity.sensacion} de 5` : null,
      nota: activity.comentario_atleta,
      deDonde: "Apuntado en TrainingPeaks",
    };
  }
  const sesionParaLaHoja = plan
    ? { id: plan.id, title: plan.title, when: tituloDelDia(dia, hoy), rpe: plan.athlete_rpe, feeling: plan.athlete_feeling, feedback: plan.athlete_feedback }
    : null;

  // ── El entrenador: su nota de Nexo anclada a la sesión, o la de TrainingPeaks. ──
  let comentario: DatosDeLaFicha["comentario"] = null;
  const nota = plan && athlete.coach_id ? (await leerNotasDeLasSesiones(athlete.id, athlete.coach_id, [plan.id])).get(plan.id) : undefined;
  if (nota) {
    const nombre = primerNombre(nota.nombre);
    comentario = { nombre, responderA: nombre, iniciales: nota.iniciales, cuando: nota.cuando, texto: nota.texto };
  } else if (activity.comentario_entrenador) {
    comentario = { nombre: "Tu entrenador", responderA: "tu entrenador", iniciales: "", cuando: null, texto: activity.comentario_entrenador };
  }

  // ── Aplausos del grupo (solo si la base ya tiene con qué responder). ──
  const aplausos = await leerAplausosDeLaFicha(
    supabase,
    plan ? { tipo: "sesion", id: plan.id } : activity.intervals_id ? { tipo: "actividad", id: activity.intervals_id } : null,
  );

  const enInterior = activity.trainer === true || /^Virtual/.test(activity.sport_type ?? "");
  const notas: string[] = [];
  if (enInterior) notas.push("Interior");
  if (activity.origen === "NEXO_FIT") notas.push("Subida a mano");
  if (disciplina === "ciclismo" && activity.device_watts === false && activity.average_watts != null) notas.push("Potencia estimada");

  const opciones: DatosDeLaFicha["menu"]["opciones"] = [];
  if (origenDeSegmento) opciones.push({ etiqueta: "Crear segmento", href: `/rutas/segmentos/nuevo?actividad=${origenDeSegmento}` });
  if (activity.intervals_id && activity.origen !== "NEXO_FIT") {
    opciones.push({ etiqueta: "Ver en intervals.icu", href: `https://intervals.icu/activities/${activity.intervals_id}`, externo: true });
  }

  const d: DatosDeLaFicha = {
    id: activity.id,
    titulo,
    disciplina,
    fecha: `${tituloDelDia(dia, hoy)}${activity.sin_hora ? "" : `, ${horaCorta(formatTimeShort(activity.start_date_local))}`}`,
    chip: chipDelPlan(plan) ?? (plan ? null : { texto: "Sin plan", estado: "neutro" }),
    sinPlan: plan
      ? null
      : sesionesDelDia === 0
        ? { titulo: "Sin plan para este día.", texto: "La has hecho por tu cuenta: cuenta en tu carga, sin comparar con nada." }
        : { titulo: "No está unida a ninguna sesión.", texto: "Ese día tenías plan, pero esta actividad no casó con él: cuenta en tu carga, sin comparar con nada." },
    notas,
    volver,
    cifras: cifrasDeLaFicha(activity, cfg, largos),
    mapa: traza
      ? {
          traza,
          etiquetas: [
            formatDistance(activity.distance_m, disciplina),
            activity.total_elevation_gain != null && activity.total_elevation_gain > 0 ? `${Math.round(activity.total_elevation_gain)} m+` : SIN_DATO,
          ].filter((x) => x !== SIN_DATO),
        }
      : null,
    sinRecorrido: traza ? null : motivoSinRecorrido({ origen: activity.origen, sin_hora: activity.sin_hora, enInterior, disciplina }),
    series,
    conPotencia,
    plan: plan
      ? {
          titulo: tituloConTipo(plan.title, plan.tipo),
          // A ESA sesión del día, no a la primera (`lib/detalle-sesion/enlace.ts`).
          href: hrefDeLaFicha(dia, { sesion: plan.id }),
          filas: filasDelPlan(
            { duration_s: plan.planned?.duration_s ?? null, distance_m: plan.planned?.distance_m ?? null, tss: plan.planned_tss ?? null },
            { moving_time_s: activity.moving_time_s, distance_m: activity.distance_m, tss: activity.tss },
            disciplina,
          ),
          repeticiones: repeticionesDeLaFicha(intervalos, overlay, vatiosDeLaZona),
        }
      : null,
    zonas: zonasDePotencia || zonasDePulso ? { potencia: zonasDePotencia, pulso: zonasDePulso } : null,
    vueltas,
    sensaciones,
    sesionParaLaHoja,
    comentario,
    aplausos,
    menu: {
      opciones,
      origen: [etiquetaOrigen(activity), activity.device_name].filter(Boolean).join(", con ") || null,
    },
  };

  // ── Lo que la maqueta no dibuja y la pantalla ya enseñaba, en el idioma de
  // la ficha: los largos de la piscina, las mejores marcas, el clima y, al
  // final, lo que el atleta escribió y los segmentos de la salida. Altitud,
  // vueltas y parciales ya van arriba, en las gráficas y en su tabla.
  const largosNadados = reconstruido?.largos && reconstruido.largos.length > 0 ? reconstruido.largos : null;
  const filasDeLargos: FilaDeVuelta[] | null = largosNadados
    ? largosNadados.map((l, i) => ({
        n: i,
        nombre: l.descanso ? "Descanso" : `Largo ${l.n ?? ""}${l.estilo ? `, ${l.estilo.toLowerCase()}` : ""}`.trim(),
        tiempo: formatTimePrecise(l.tiempo_s),
        esfuerzo: l.ritmo_100m_s ? formatPaceValue(l.ritmo_100m_s) : null,
        pulso: l.brazadas != null ? String(l.brazadas) : null,
      }))
    : null;
  const nadados = largosNadados?.filter((l) => !l.descanso).length ?? 0;

  // El récord sale de la copia guardada de los picos (una fila, por su clave):
  // solo se pide si hay marcas del deporte de esa curva. Nada del histórico.
  const conRecord = (disciplina === "ciclismo" && datos.marcas.potencia.length > 0) || (disciplina === "carrera" && datos.marcas.distancia.length > 0);
  const records = conRecord ? await leerRecordsGuardados(supabase, athlete.id) : null;
  const mejores = marcasDeLaFicha(datos.marcas, {
    disciplina,
    ids: [activity.id, activity.intervals_id, activity.trainingpeaks_id, activity.trainingpeaks_id ? `tp-${activity.trainingpeaks_id}` : null],
    records,
  });

  const extra = (
    <>
      {filasDeLargos ? (
        <Seccion id="largos" titulo="Largos" alLado={`${nadados} × ${reconstruido?.piscina_m ?? "?"} m`} className={fichaCss.tarjetaDeTabla}>
          <VueltasDeLaFicha
            filas={filasDeLargos}
            columnaDeEsfuerzo="Ritmo /100 m"
            conPulso={filasDeLargos.some((f) => f.pulso != null)}
            columnaDePulso="Brazadas"
          />
        </Seccion>
      ) : null}
      <TusMejores grupos={mejores} />
      {datos.clima ? <ElTiempoQueHizo clima={datos.clima} /> : null}
      {haySegmentos || activity.description ? (
        <Seccion id="mas" titulo="Más de esta salida" tarjeta={false}>
          <div className={fichaCss.masDatos}>
            {activity.description ? <p className={fichaCss.descripcion}>{activity.description}</p> : null}
            {haySegmentos && origenDeSegmento ? <SegmentosDeLaActividad actividadId={origenDeSegmento} datos={deSegmentos} /> : null}
          </div>
        </Seccion>
      ) : null}
    </>
  );

  return (
    <Pantalla>
      <FichaDeLaActividad d={d} extra={extra} />
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Actividad" };
