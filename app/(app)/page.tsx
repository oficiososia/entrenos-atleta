import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { estadoDeLaForma, formaHasta, sesionesDeLaVentana } from "@/lib/athlete/datos-de-la-forma";
import { fetchVentanaRecienteOrThrow } from "@/lib/athlete/ventana-reciente";
import type { AthleteAssignment, VentanaDelAtleta } from "@/lib/athlete/queries";
import { actividadesSinContar } from "@/lib/athlete/lo-hecho";
import { diasDelCalendario, resumenSemanal } from "@/lib/athlete/resumen-semanal";
import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { rotuloDelBloque, rotuloDeLaSemana, type BloqueDeHoy } from "@/components/hoy/bloque-de-hoy";
import { leerBloqueDeHoy } from "@/components/hoy/bloque-de-hoy-servidor";
import { getPmcForecastForAthlete } from "@/lib/actividades/cached-queries";
import { proximaCarrera } from "@/lib/athlete/panel-de-hoy";
import { todayIso as computeTodayIso, weekIsosOf } from "@/lib/athlete/agenda";
import { fetchCurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import {
  eventsByDateSet,
  fetchMyGoalEvents,
} from "@/lib/athlete/goal-events";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { exigenciaPrincipal, type Exigencia } from "@/lib/rutas/exigencia";
import { Page } from "@/components/layout/layouts";
import { BotonesDeHoy } from "@/components/hoy/botones-de-hoy";
import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import { leerNotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador-queries";
import { fetchUnreadCount } from "@/lib/athlete/messages";
import { DescargarApp } from "@/components/pwa/descargar-app";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { leerNovedades } from "@/lib/avisos/leer";
import { calladosDelServidor, COOKIE_DE_CALLADOS } from "@/lib/avisos/callados";
import { atletaCorto, COOKIE_DE_LEIDOS, leerLeidos } from "@/lib/avisos/leidos";
import type { Novedad } from "@/lib/avisos/modelo";
import { faltanHorasObjetivo, pendientesDe, type Integraciones } from "@/lib/avisos/pendientes";
import { sinNingunaConexion } from "@/lib/integraciones/pasos";
import { RELOJ_APAGADO } from "@/lib/intervals-icu/reloj-automatico";
import { BannerDondeEntrenar } from "@/components/hoy/banner-donde-entrenar";
import { buildHoyView, fechaLarga } from "@/components/hoy/view-model";
import { HoyScreen } from "@/components/hoy/hoy-screen";
import { HechoAdemas, HechoSinSesion } from "@/components/hoy/lo-hecho";
import { AccesoConHoja } from "@/components/hoy/accesos";
import { Icon } from "@/components/ui/icon";
import { TirarParaRecargar } from "@/components/ui/tirar-para-recargar";
import {
  CabezaDeSeccion,
  EsqueletoDeHoy,
  EsqueletoDeSesion,
  EsqueletoDelTiempo,
  SemanaEsqueleto,
} from "@/components/hoy/esqueletos";
import { EsqueletoSaliente, Pantalla, Revelado } from "@/components/layout/transiciones";
import { HoyEmpty } from "@/components/hoy/hoy-empty";
import { HoyLoadError } from "@/components/hoy/hoy-load-error";
import { TraerAlAbrir } from "@/components/hoy/traer-al-abrir";
import { TiempoDeHoyServidor } from "@/components/hoy/tiempo-de-hoy-servidor";
import { TiempoConRespaldo } from "@/components/hoy/tiempo-de-hoy-vista";
import { LoUltimo } from "@/components/hoy/lo-ultimo";
import { TuSemana } from "@/components/semana/tu-semana";
import { diasConForma } from "@/components/forma/forma";
import { hastaElDia, serieDelPmc } from "@/components/forma/serie";
import { FormaVacia, TarjetaDeForma, TarjetaDeFormaEsqueleto } from "@/components/forma/tarjeta-de-forma";
import { TuLesion } from "@/components/lesiones/tu-lesion";
import { leerMiLesion, type MiLesionLeida } from "@/lib/lesiones/mi-lesion-queries";
import { dolorPorSesion, lesionesParaElDolor, pideDolor } from "@/lib/lesiones/dolor-del-atleta";
import { sesionesParaLaMananaSiguiente } from "@/lib/lesiones/para-el-atleta";
import { leerElGrupoEnHoy, type ElGrupoEnHoy } from "@/lib/grupo-social/en-hoy-queries";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";

import s from "@/components/hoy/pantalla.module.css";

/**
 * «HOY», dirección A · Sesión (23-dic-2026). Lo que hay que saber antes de
 * salir, en este orden:
 *
 *   1. El título grande de iOS, «Hoy», con la fecha y el bloque; al bajar se
 *      pliega en una barra con desenfoque (`CabeceraGrande`, compartida).
 *   2. El tiempo a todo el ancho: ocho horas con tu sesión marcada y qué
 *      ponerte (`TiempoDeHoyServidor`).
 *   3. «Tu sesión»: la tarjeta con su estructura por zonas, que lleva al
 *      detalle con el elemento compartido (`HoyScreen`).
 *      Lo que ha hecho por su cuenta va debajo; sin sesión, en su sitio
 *      (`lo-hecho.tsx`). «Descanso», solo si no consta que haya entrenado.
 *   4. «Tu semana»: lo que lleva y lo previsto, y el paso a la pantalla de la
 *      semana (`/calendario/semana`).
 *   5. «Tu forma»: seis semanas de forma y fatiga y las tres cifras
 *      (`components/forma/`, compartido con otras pantallas).
 *   6. «Lo último»: la insignia, tu grupo, tu entrenador y tu carrera.
 *
 * CARGA: la página solo espera a saber quién eres; cada bloque lanza su
 * lectura a la vez que los demás y se revela por su cuenta (`<Revelado>`,
 * fundido del esqueleto al dato). El tiempo enseña mientras tanto el último
 * guardado en el dispositivo, con su hora. La sesión, lo hecho hoy y «Tu
 * semana» salen de UNA ventana (`ventana-reciente.ts`): sus sesiones, que
 * comparte con la barra lateral, y las actividades de cinco semanas.
 *
 * ESTADOS: sin plan esta semana, «Semana en blanco» (`HoyEmpty`, que
 * distingue «no tienes nada» de «tu plan arranca el día X», la distinción
 * que costó 179cc00/7fc3d7f); descanso, dicho; hecha, con su chip y lo que
 * contaste; fallo de carga, `HoyLoadError`, que no se parece en nada al
 * vacío.
 *
 * El filtro de día sigue en `?day=YYYY-MM-DD` (lo usa el resumen lateral),
 * dentro de la semana en curso, con «Volver a hoy».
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
    <Pantalla entrada="escalonada">
      {/* Lo entrenado desde el cron, al abrir: si llega, «Hoy» se refresca solo. */}
      <TraerAlAbrir />
      <Suspense
        fallback={
          <EsqueletoSaliente>
            <EsqueletoDeHoy />
          </EsqueletoSaliente>
        }
      >
        <HoyContent filterDate={filterDate} />
      </Suspense>
    </Pantalla>
  );
}

async function HoyContent({ filterDate }: { filterDate: string | null }) {
  // FUERA de todo try: `requireAthlete` redirige (a /login o /sin-vincular) y
  // un redirect de Next viaja como excepción.
  const athlete = await requireAthlete();

  const todayIso = computeTodayIso();
  const weekIsos = weekIsosOf(todayIso);
  // Un `?day=` fuera de la semana en curso se ignora y manda hoy. Para mirar
  // un día cualquiera está /calendario/dia/…
  const focusIso = filterDate && weekIsos.includes(filterDate) ? filterDate : todayIso;

  // TODO sale ya, a la vez. Ninguna lanza: cada una se atrapa aquí y su
  // bloque dice su fallo.
  const carga = cargaDeHoy(athlete.id, weekIsos, todayIso);
  const bloque = createClient().then((sb) => leerBloqueDeHoy(sb, athlete.id, weekIsos[0]));
  const grupo = leerGrupo();
  const integraciones = leerIntegraciones().catch((e: unknown) => {
    unstable_rethrow(e);
    console.error("[HoyPage] integraciones", e);
    return null;
  });
  const faltanHoras = faltanHorasObjetivo(athlete).catch(() => false);
  const sinLeer = fetchUnreadCount(athlete.id).catch(() => 0);
  // La gráfica de forma (`components/forma`) son seis semanas, pero pueden acabar
  // antes de hoy. Un año cuesta lo mismo: la serie se calcula entera y se recorta.
  const pmc = getPmcForecastForAthlete(athlete.id, 365, 0).catch((e: unknown) => {
    unstable_rethrow(e);
    console.error("[HoyPage] forma", e);
    return null;
  });
  // La nota del entrenador prefiere el mensaje de la sesión en foco, que se
  // sabe cuando llega la carga.
  const foco = promesaPendiente<string | null>();
  carga.then((c) => foco.resolver(c.estado === "ok" ? enFoco(c, todayIso, focusIso).hero?.id ?? null : null));
  const nota = leerNotaDelEntrenador(athlete.id, athlete.coach_id, foco.promesa).catch(() => null);
  const sesionesDeHoy = carga.then((c) => (c.estado === "ok" ? c.assignments : []));
  const carrera = carga.then((c) => (c.estado === "ok" ? proximaCarrera(c.goalEvents, todayIso).siguiente : undefined));
  // El punto de la campana: lo que este dispositivo aún puede tener sin leer
  // (lo llegado después de su último «todo leído», que está en la cookie).
  // Dos lecturas con ese suelo, casi siempre vacías; las carreras ya vienen en
  // la carga y los comentarios solo se miran si el chat tiene algo sin leer.
  // Va dentro del `<Suspense>` de los botones y nunca lanza: sin punto.
  const novedades = leerNovedades(athlete, {
    carreras: carga.then((c) => (c.estado === "ok" ? c.goalEvents : null)),
    leidos: cookies().then((g) => leerLeidos(g.get(COOKIE_DE_LEIDOS)?.value, atletaCorto(athlete.id))),
    sinLeerEnElChat: sinLeer,
  });

  return (
    <Page className={s.pagina}>
      {/* Tirar hacia abajo, arriba del todo, vuelve a pedir la pantalla. */}
      <TirarParaRecargar />

      <CabeceraGrande
        titulo="Hoy"
        subtitulo={
          <>
            {fechaLarga(todayIso)}
            <Suspense fallback={null}>
              <Bloque bloque={bloque} carga={carga} />
            </Suspense>
          </>
        }
        acciones={
          // Los mismos botones, quietos, mientras se sabe qué avisos hay.
          <Suspense fallback={<BotonesDeHoy pendientes={[]} />}>
            <Botones
              faltanHoras={faltanHoras}
              integraciones={integraciones}
              sinLeer={sinLeer}
              novedades={novedades}
              atleta={atletaCorto(athlete.id)}
            />
          </Suspense>
        }
      />

      <div className={s.primera}>
        {/* Mientras Open-Meteo contesta, el último tiempo guardado de hoy. */}
        <TiempoConRespaldo fecha={todayIso}>
          <Revelado fallback={<EsqueletoDelTiempo />}>
            <TiempoDeHoyServidor fecha={todayIso} sesiones={sesionesDeHoy} />
          </Revelado>
        </TiempoConRespaldo>
      </div>

      <section aria-labelledby="hoy-sesion" className={s.seccion}>
        <CabezaDeSeccion
          id="hoy-sesion"
          titulo="Tu sesión"
          detalle={
            <Suspense fallback={null}>
              <SemanaDelBloque bloque={bloque} />
            </Suspense>
          }
          enlace={
            <Link href="/calendario" className={s.cabezaEnlace}>
              Calendario
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        />
        <Revelado fallback={<EsqueletoDeSesion />}>
          <SesionDeHoy
            athlete={athlete}
            carga={carga}
            todayIso={todayIso}
            focusIso={focusIso}
            weekIsos={weekIsos}
            integraciones={integraciones}
          />
        </Revelado>
      </section>

      {/* La sección entera: sin plan ni nada hecho en cinco semanas, no sale. */}
      <Revelado fallback={<SemanaEsqueleto />}>
        <SemanaDeHoy carga={carga} todayIso={todayIso} lunes={weekIsos[0]!} />
      </Revelado>

      <section aria-labelledby="hoy-forma" className={s.seccion} data-tour="hoy-forma">
        <CabezaDeSeccion
          id="hoy-forma"
          titulo="Tu forma"
          enlace={
            <Link href="/analitica" className={s.cabezaEnlace}>
              Analítica
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        />
        <Revelado fallback={<TarjetaDeFormaEsqueleto />}>
          <FormaDeHoy pmc={pmc} carga={carga} hoy={todayIso} />
        </Revelado>
      </section>

      <Revelado fallback={null}>
        <LoUltimo grupo={grupo} nota={nota} carrera={carrera} hoy={todayIso} />
      </Revelado>

      <div className={s.pieDePagina}>
        <DescargarApp variante="enlace" />
      </div>
    </Page>
  );
}

/* ───────────────────────────────────────────────────────────  Bloques */

/** «· Bloque base» tras la fecha, cuando la carga lo sabe. */
/** «· Bloque 4 · Específico» tras la fecha; sin bloque leído, la fase de siempre. */
async function Bloque({ bloque, carga }: { bloque: Promise<BloqueDeHoy | null>; carga: Promise<Carga> }) {
  const [b, c] = await Promise.all([bloque, carga]);
  const rotulo = rotuloDelBloque(b) ?? (c.estado === "ok" ? c.micro?.mesocycleLabel : null);
  return rotulo ? <> · {rotulo}</> : null;
}

/** «Semana 2 de 3» junto a «Tu sesión». */
async function SemanaDelBloque({ bloque }: { bloque: Promise<BloqueDeHoy | null> }) {
  return rotuloDeLaSemana(await bloque);
}

async function Botones({
  faltanHoras,
  integraciones,
  sinLeer,
  novedades,
  atleta,
}: {
  faltanHoras: Promise<boolean>;
  integraciones: Promise<Integraciones>;
  sinLeer: Promise<number>;
  /** Los avisos con hora: los no leídos encienden el punto de la campana. */
  novedades: Promise<Novedad[]>;
  /** De quién es lo leído en este dispositivo (`atletaCorto`). */
  atleta: string;
}) {
  const [horas, i, n, nuevos, galletas] = await Promise.all([faltanHoras, integraciones, sinLeer, novedades, cookies()]);
  const pendientes = pendientesDe(horas, i);
  return (
    <BotonesDeHoy
      pendientes={pendientes.ids}
      mensajes={{ sinLeer: n }}
      conectable={pendientes.conectable}
      novedades={nuevos}
      atleta={atleta}
      leidosDelServidor={galletas.get(COOKIE_DE_LEIDOS)?.value ?? ""}
      calladosDelServidor={calladosDelServidor(galletas.get(COOKIE_DE_CALLADOS)?.value)}
    />
  );
}

/** «Tu sesión»: la tarjeta, el descanso, la semana en blanco o el fallo. */
async function SesionDeHoy({
  athlete,
  carga,
  todayIso,
  focusIso,
  weekIsos,
  integraciones,
}: {
  athlete: Athlete;
  carga: Promise<Carga>;
  todayIso: string;
  focusIso: string;
  weekIsos: string[];
  integraciones: Promise<Integraciones>;
}) {
  const c = await carga;
  if (c.estado === "error") return <HoyLoadError detail={c.detalle} />;
  // Lo hecho ese día que ninguna sesión suya enseña ya.
  const hecho = actividadesSinContar(focusIso, c.ventana.actividades ?? [], c.assignments);
  if (c.assignments.length === 0 && hecho.length === 0) {
    // Si no se pudieron leer, tampoco se puede decir que la semana esté en blanco.
    const haEntrenado = c.ventana.actividades?.some((a) => a.start_date_local.slice(0, 10) >= weekIsos[0]!) ?? true;
    return <HoyEmpty todayIso={todayIso} semana={weekIsos} haEntrenado={haEntrenado} />;
  }

  const i = await integraciones;
  // El interruptor del reloj automático (lib/intervals-icu/reloj-automatico.ts):
  // apagado, ni «Mandar al reloj» ni sus promesas. Sin lectura, apagado.
  const reloj = i?.reloj ?? RELOJ_APAGADO;
  const view = enFoco(c, todayIso, focusIso, conIntervals(i));
  const { lesion } = c;

  return (
    <HoyScreen
      view={view}
      // Para el sello al marcarla hecha: «¡Bien, Carla!».
      nombre={athlete.first_name?.trim() || null}
      accesos={{
        lesion: (
          <AccesoLesion
            lectura={lesion}
            mananas={mananasDeAyer(lesion, [...c.previousWeek, ...c.assignments], todayIso)}
            hoy={todayIso}
          />
        ),
        dondeEntrenar: await bannerDondeEntrenar(athlete.id, view, c.assignments),
      }}
      sinSesion={hecho.length > 0 ? <HechoSinSesion actividades={hecho} fecha={focusIso} hoy={todayIso} /> : undefined}
      hecho={
        view.hero && hecho.length > 0 ? (
          <HechoAdemas
            actividades={hecho}
            rotulo={`${view.hero.done ? "También" : "Hecho"} ${focusIso === todayIso ? "hoy" : "ese día"}`}
          />
        ) : null
      }
      actividadesSinLeer={c.ventana.actividades === null}
      datos={estadoDeLaForma({ hoy: todayIso, tramo: c.ventana.tramo, sesiones: sesionesDeLaVentana(c.ventana.asignaciones) })}
      dolor={lesion.estado === "ok" && pideDolor(lesion.tarjetas) ? dolorPorSesion(lesion.reportes) : null}
      lesionesDelDolor={lesion.estado === "ok" ? lesionesParaElDolor(lesion.tarjetas) : []}
      relojAutomatico={reloj.automatico}
    />
  );
}

/**
 * «Tu semana»: con las lecturas de la carga del día, ni una más. No sale si no
 * hay nada que decir (atleta nuevo, sin plan ni actividades en cinco semanas)
 * ni si la carga falló: eso ya lo dice «Tu sesión».
 */
async function SemanaDeHoy({ carga, todayIso, lunes }: { carga: Promise<Carga>; todayIso: string; lunes: string }) {
  const c = await carga;
  if (c.estado === "error") return null;
  const { actividades, sueltas, tramo } = c.ventana;
  if (c.assignments.length === 0 && (actividades ?? []).length === 0) return null;
  const resumen = resumenSemanal({
    lunes,
    hoy: todayIso,
    // Con las sesiones de la semana pasada: un silencio que viene de ella puede ser descanso del plan.
    porFecha: diasDelCalendario(c.ventana.asignaciones, sueltas),
    actividades: actividades ?? [],
    tramo,
  });
  return (
    <section aria-labelledby="hoy-semana">
      <CabezaDeSeccion id="hoy-semana" titulo="Tu semana" />
      <TuSemana resumen={resumen} sinLeer={actividades === null} />
    </section>
  );
}

/**
 * «Tu forma»: la gráfica de seis semanas. Un fallo se dice; sin carga todavía,
 * también. Si pueden faltar actividades (`datos-de-la-forma.ts`, con la ventana
 * ya leída) acaba en el último día con datos y no habla de hoy.
 */
async function FormaDeHoy({
  pmc,
  carga,
  hoy,
}: {
  pmc: Promise<Awaited<ReturnType<typeof getPmcForecastForAthlete>> | null>;
  carga: Promise<Carga>;
  hoy: string;
}) {
  const [p, c] = await Promise.all([pmc, carga]);
  if (!p || (p.estado === "error" && p.historical.length === 0)) {
    return (
      <p role="status" className={`${s.tarjeta} ${s.fallo}`}>
        No se ha podido leer tu forma. Vuelve a abrir «Hoy» en un rato.
      </p>
    );
  }
  // Lo medido, la misma serie que el Calendario y Analítica (`components/forma/serie`).
  const serie = serieDelPmc({ historical: p.historical });
  if (diasConForma(serie) === 0) return <FormaVacia />;
  const datos = c.estado === "ok" ? { tramo: c.ventana.tramo, sesiones: sesionesDeLaVentana(c.ventana.asignaciones) } : { tramo: undefined, sesiones: [] };
  const hasta = formaHasta(estadoDeLaForma({ hoy, ...datos, serie: p.historical }));
  return <TarjetaDeForma serie={hasta ? hastaElDia(serie, hasta, hoy) : serie} sinDatosDesde={hasta ?? undefined} />;
}

function enFoco(c: CargaOk, todayIso: string, focusIso: string, conIntervalsIcu = false) {
  return buildHoyView({
    assignments: c.assignments,
    micro: c.micro,
    todayIso,
    focusIso,
    eventsByDate: eventsByDateSet(c.goalEvents),
    conIntervals: conIntervalsIcu,
  });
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
function conIntervals(r: Integraciones): boolean {
  // El id en la ficha sin token ya no trae nada: sin reloj automático, no hay
  // «Cómo grabarlo» que valga (lib/intervals-icu/reloj-automatico.ts).
  return r ? r.reloj.automatico && !sinNingunaConexion(r.entrada) : false;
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

type Assignments = AthleteAssignment[];

type CargaOk = Loaded & { estado: "ok" };
type Carga = CargaOk | { estado: "error"; detalle?: string };

/**
 * La carga del día como promesa que NO lanza: la esperan la tarjeta, el
 * bloque del título, la banda del tiempo y la carrera, y un fallo lo pinta la
 * tarjeta (`HoyLoadError`), no se cae la pantalla.
 */
function cargaDeHoy(athleteId: string, weekIsos: string[], hoy: string): Promise<Carga> {
  return loadHoy(athleteId, weekIsos, hoy).then(
    (l): Carga => ({ estado: "ok", ...l }),
    (e: unknown): Carga => {
      unstable_rethrow(e);
      console.error("[HoyPage] carga fallida", e);
      return { estado: "error", detalle: e instanceof Error ? e.message : undefined };
    },
  );
}

interface Loaded {
  assignments: Assignments;
  previousWeek: Assignments;
  /** La ventana entera: de ella salen lo hecho hoy y «Tu semana». */
  ventana: VentanaDelAtleta;
  micro: Awaited<ReturnType<typeof fetchCurrentMicrocycleTarget>>;
  goalEvents: NonNullable<Awaited<ReturnType<typeof fetchMyGoalEvents>>>;
  lesion: MiLesionLeida;
}

/**
 * Una sola ventana de consulta para las DOS semanas: lunes-de-la-semana-pasada
 * → domingo-de-esta. La semana pasada ya no pinta cifras (desde el 29-oct la
 * semana sale de las cuentas del calendario, en el panel); se sigue leyendo
 * porque «ayer» puede caer en ella —un lunes— y la pregunta de la mañana
 * siguiente de la lesión necesita el título de esa sesión (`mananasDeAyer`).
 *
 * Las actividades, desde cuatro semanas atrás y SIEMPRE (27-dic-2026): antes
 * solo se leían si la semana tenía sesiones, y a quien entrenaba sin plan se
 * le decía «Descanso». Un fallo de las asignaciones lanza (`HoyLoadError`); uno
 * de las actividades deja el plan sin lo hecho, y la pantalla lo dice.
 */
async function loadHoy(athleteId: string, weekIsos: string[], hoy: string): Promise<Loaded> {
  const lunes = weekIsos[0]!;
  const supabase = await createClient();
  const [ventana, micro, goalEvents, lesion] = await Promise.all([
    fetchVentanaRecienteOrThrow(athleteId, hoy),
    fetchCurrentMicrocycleTarget(supabase, athleteId, weekIsos[0]),
    fetchMyGoalEvents(supabase, athleteId),
    // Su lesión no tumba la pantalla: si falla, la tarjeta lo dice y el resto sigue.
    leerMiLesion(supabase, athleteId, hoy).catch((e: unknown): MiLesionLeida => {
      console.error("[loadHoy] lesión", e);
      return { estado: "error", error: e instanceof Error ? e.message : String(e) };
    }),
  ]);

  return {
    assignments: ventana.asignaciones.filter((a) => a.scheduled_date >= lunes),
    previousWeek: ventana.asignaciones.filter((a) => a.scheduled_date < lunes),
    ventana,
    micro,
    // Si la lectura falla, Hoy solo pierde las marcas de carrera y la cuenta
    // atrás —no afirma que no haya ninguna—; el fallo ya quedó registrado.
    goalEvents: goalEvents ?? [],
    lesion,
  };
}

/* ─────────────────────────────────────────────────────────────────  Grupo */

/**
 * El grupo en «Hoy» (Amanecer, «Borja y el grupo en Hoy»): UNA lectura
 * (`leerElGrupoEnHoy`: ficha, insignias, feed y meta en paralelo) que pintan
 * dos filas de «Lo último» (`components/hoy/lo-ultimo.tsx`): la insignia
 * nueva y quién del grupo ha entrenado hoy. Sin grupo o sin consentimiento, ninguno pinta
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

/** Una promesa y su `resolve`, para dar un valor que aún no se sabe (la sesión en foco de la nota). */
function promesaPendiente<T>(): { promesa: Promise<T>; resolver: (v: T) => void } {
  let resolver: (v: T) => void = () => {};
  const promesa = new Promise<T>((r) => {
    resolver = r;
  });
  return { promesa, resolver };
}


export const metadata: Metadata = { title: "Hoy" };
