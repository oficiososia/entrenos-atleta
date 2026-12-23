import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { leerActividades } from "@/lib/actividades/leer";
import { Page } from "@/components/layout/layouts";
import s from "@/components/analitica/analitica.module.css";
import { Cielo } from "@/components/layout/cielo";
import { TituloDeAnalitica } from "@/components/analitica/titulo";
import { CifrasDeCarga } from "@/components/analitica/cifras-de-carga";
import chartStyles from "@/components/actividades/actividades.module.css";
import { AyudaDeTermino } from "@/components/ayuda/ayuda-de-termino";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getZonesAggregateForAthlete,
  getPicosForAthlete,
  getRunPowerForAthlete,
  getAthleteTotalsForAthlete,
  getPmcForecastForAthlete,
} from "@/lib/actividades/cached-queries";
import { PmcYPrevision } from "@/components/actividades/pmc-y-prevision";
import { leerPeriodosDeMiLesion } from "@/lib/lesiones/mi-lesion-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { fitPowerDurationModel } from "@/lib/actividades/power-duration";
import { leerPeriodoDePicos, type PeriodoDePicos } from "@/lib/actividades/periodos-de-picos";
import { PicosDelAtleta } from "@/components/analitica/picos-del-atleta";
import { EstadoDePicos } from "@/components/analitica/estado-de-picos";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { pickDefaultTimeframe, type ZoneMetric } from "@/lib/actividades/zones-aggregate";
import { ZonesAggregateChart } from "@/components/actividades/zones-aggregate-chart";
import { MmpCurveChart } from "@/components/actividades/mmp-curve-chart";
import { PowerDurationCurve } from "@/components/actividades/power-duration-curve";
import { ZoneBars } from "@/components/actividades/zone-bars";
import { TotalsByDiscipline } from "@/components/actividades/totals-by-discipline";
import {
  ZonesAggregateControls,
  type MetricKey,
  type RangeKey,
  type SportFilterKey,
} from "@/components/actividades/zones-aggregate-controls";
import { CambioDeContenido, Pantalla, Revelado } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";

/** Solo reconoce valores EXPLÍCITOS; `null` = ausente o irreconocible. */
function parseRangeParam(v: string | undefined): RangeKey | null {
  switch (v) {
    case "7":
      return 7;
    case "30":
      return 30;
    case "90":
      return 90;
    case "9999":
      return 9999;
    default:
      return null;
  }
}

/**
 * Fecha (ISO) de la actividad más reciente del atleta (de cualquier fuente:
 * intervals.icu o TrainingPeaks), o `null` si no tiene ninguna. Solo la más reciente
 * (`limite: 1`) — así elegimos el periodo por defecto sin disparar el agregado de zonas
 * una vez por cada rango candidato (7/30/90/Todo); ver `pickDefaultTimeframe`.
 * La misma fecha también sirve para no confundir, en el estado vacío de
 * abajo, "nada en este filtro" con "nada en absoluto".
 *
 * `ok: false` cuando la consulta FALLA: entonces no se sabe si hay actividades,
 * y la pantalla no puede decir «aún no has sincronizado nada».
 */
async function fetchLastActivityIso(
  athleteId: string,
): Promise<{ ok: true; iso: string | null } | { ok: false }> {
  const supabase = await createClient();
  const lectura = await leerActividades(supabase, {
    athleteIds: [athleteId],
    limite: 1,
  });
  if (!lectura.ok) {
    console.error("[analitica] última actividad", lectura.error);
    return { ok: false };
  }
  return { ok: true, iso: lectura.actividades[0]?.start_date_local ?? null };
}

function parseMetric(v: string | undefined): MetricKey {
  if (v === "power" || v === "hr") return v;
  return "hr";
}

function parseSport(v: string | undefined): SportFilterKey {
  if (v === "carrera" || v === "ciclismo" || v === "natacion" || v === "all") {
    return v;
  }
  return "all";
}

function sportToDisciplineKey(s: SportFilterKey): DisciplineCode | "all" {
  return s === "all" ? "all" : s;
}

/** Aviso si la combinación métrica × deporte no aplica (potencia en natación). */
function incompatibilityNotice(
  metric: MetricKey,
  sport: SportFilterKey,
): string | null {
  if (metric === "power" && sport === "natacion") {
    return "No hay zonas de potencia en natación.";
  }
  return null;
}

/** `2026-11-27` → «27 nov». */
function fechaCorta(dia: string): string {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${dia}T00:00:00Z`))
    .replace(".", "");
}

const chartSkeleton = <Skeleton className={`rounded-[var(--radius-tarjeta)] ${s.ancha} h-64`} />;

/**
 * Silueta de «Totales por disciplina».
 *
 * Mide LO MISMO que la tarjeta que va a llegar (rótulo, selector y tabla de
 * tres disciplinas) porque la versión de antes era una caja de 176 px y la
 * sección real medía 492: al resolverse, empujaba 316 px hacia abajo todo lo
 * que venía después (CLS 0,2175 en 390×844). Un esqueleto que miente sobre su
 * tamaño se percibe peor que no poner ninguno.
 */
const totalsSkeleton = <Skeleton aria-hidden className="rounded-[var(--radius-tarjeta)] h-[350px] w-full sm:h-[358px]" />;

/**
 * «Tu carga» (CTL · ATL · TSB con la previsión): vivía en Actividades, donde el
 * tutorial no la prometía y nadie la buscaba (QA 9-nov, flujo 2). Desde el
 * 14-nov es la PRIMERA tarjeta de Analítica (plan de intuitividad, P3) y
 * Actividades se queda con la lista. «Ver la carga» de Hoy trae aquí
 * (`#carga`). 90 días a la vista y 60 de previsión, los de siempre: el CTL de
 * hoy es el mismo que el de Hoy y el de su entrenador.
 */
async function CargaSection({ athleteId }: { athleteId: string }) {
  const [pmc, lesiones] = await Promise.all([
    getPmcForecastForAthlete(athleteId, 90, 60),
    // Los tramos de su lesión: una banda sobre la PMC.
    createClient().then((supabase) => leerPeriodosDeMiLesion(supabase, todayIso())),
  ]);
  // Sin carga, ni título ni caja con «Sin datos» dentro; si no se pudo leer, se dice.
  if (pmc.estado !== "error" && pmc.historical.length === 0) return null;
  return (
    <section id="carga" className={`vidrio relleno-tarjeta scroll-mt-4 ${s.ancha}`} aria-labelledby="analitica-carga">
      {/* El margen del rótulo pasa a la fila: dentro, descentraba el «?» 6 px (B-17). */}
      <div className="mb-3 flex items-center gap-1">
        <h2 id="analitica-carga" className="rotulo mb-0">
          Tu carga
        </h2>
        <AyudaDeTermino termino="forma" />
      </div>
      <PmcYPrevision pmc={pmc} lesiones={lesiones} />
    </section>
  );
}

/* --------------------------------------------------------------------------
 * Async sub-components — stream in after the lighter zones section renders.
 * -------------------------------------------------------------------------- */

/**
 * Totales por disciplina, sumados de todas sus actividades. Va en Suspense
 * porque lee el histórico entero.
 */
async function TotalsSection({ athleteId }: { athleteId: string }) {
  const result = await getAthleteTotalsForAthlete(athleteId);

  return (
    <section className={`vidrio relleno-tarjeta`}>
      <h2 className="rotulo">Totales por disciplina</h2>
      <TotalsByDiscipline result={result} />
    </section>
  );
}

/**
 * Las curvas de picos (potencia de bici y ritmo de carrera, `getPicosForAthlete`)
 * y, debajo, el modelo de potencia de los últimos 90 días. «Su FTP» es el
 * VIGENTE, el de sus zonas (el de su entrenador): el modelo compara con lo
 * mismo que enseña /zonas.
 */
async function PicosSection({
  athleteId,
  periodo,
  mostrarBici,
  mostrarCarrera,
}: {
  athleteId: string;
  periodo: PeriodoDePicos;
  mostrarBici: boolean;
  mostrarCarrera: boolean;
}) {
  const supabase = await createClient();
  const athlete = await requireAthlete();
  const [lectura, vigentes] = await Promise.all([
    getPicosForAthlete(athleteId),
    getUmbralesVigentes(
      supabase,
      athleteId,
      typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0
        ? athlete.body_weight_kg
        : null,
    ),
  ]);

  // Nunca un esqueleto para siempre (23-dic): la primera vez, «Calculando…» (y
  // se refresca sola cuando está); si falla, el aviso con «Reintentar».
  if (!lectura.ok) {
    return <EstadoDePicos modo={lectura.calculando ? "calculando" : "error"} className={s.ancha} />;
  }

  const modelo = lectura.modelo.conPotencia > 0 ? lectura.modelo : null;

  return (
    <>
      {/* Las de la última vez mientras se ponen al día en segundo plano. */}
      {lectura.actualizadoEl ? (
        <p className={`${s.ancha} text-[0.75rem] text-[color:var(--color-fg-subtle)]`}>
          Curvas actualizadas el {fechaCorta(lectura.actualizadoEl)} · poniéndose al día
          <EstadoDePicos modo="al-dia" />
        </p>
      ) : null}
      <PicosDelAtleta
        hoy={lectura.hoy}
        inicial={periodo}
        porPeriodo={lectura.porPeriodo}
        mostrarBici={mostrarBici}
        mostrarCarrera={mostrarCarrera}
      />
      {mostrarBici && modelo ? (
        <section className={`vidrio relleno-tarjeta ${s.ancha}`}>
          {/* El margen del rótulo pasa a la fila: dentro, descentraba el «?» 6 px (B-17). */}
          <div className="mb-3 flex items-center gap-1">
            <h2 className="rotulo mb-0">Modelo de potencia · 90 días</h2>
            <AyudaDeTermino termino="ftp" />
          </div>
          <PowerDurationCurve
            mmp={modelo.puntos}
            model={fitPowerDurationModel(modelo.puntos)}
            currentFtp={vigentes?.ftpWatts ?? null}
          />
        </section>
      ) : null}
    </>
  );
}

/**
 * Potencia de carrera (Stryd). Solo aparece si el atleta corre con
 * potenciómetro — si no hay datos, no renderiza nada (sin secciones vacías).
 */
async function RunPowerSection({ athleteId }: { athleteId: string }) {
  const data = await getRunPowerForAthlete(athleteId, 90);
  if (!data.hasPower) return null;

  return (
    <>
      <section className={`vidrio relleno-tarjeta ${s.ancha}`}>
        <h2 className="rotulo">Potencia de carrera (Stryd)</h2>
        {/* Mismo reparto gráfica/pie que en la curva de ciclismo — ver el
            comentario largo de `CurvaDePotenciaYModelo`
            (components/actividades/curva-de-potencia-y-modelo.tsx). */}
        <div className={chartStyles.consulta}>
          <div className={chartStyles.partidoNota}>
            <MmpCurveChart
              current={data.mmp}
              emptyDescription="Cuando tengas carreras con potencia (Stryd), aquí verás tu curva."
            />
            <p className="text-[0.75rem] text-[color:var(--color-fg-subtle)]">
              Últimos 90 días. Solo carreras con potencia —{" "}
              {data.activitiesWithPower}{" "}
              {data.activitiesWithPower === 1 ? "carrera" : "carreras"}.
            </p>
          </div>
        </div>
      </section>

      <section className={`vidrio relleno-tarjeta ${s.ancha}`}>
        <h2 className="rotulo">Modelo de potencia (carrera)</h2>
        <PowerDurationCurve mmp={data.mmp} model={data.model} sport="running" />
        <p className={s.pie}>
          Modelo Monod-Scherrer P(t) = CP + W&apos;/t ajustado sobre
          esfuerzos de 2–20 min de carrera.
        </p>
      </section>

      {data.powerZoneBuckets && data.model && (
        <section className={`vidrio relleno-tarjeta ${s.ancha}`}>
          <h2 className="rotulo">Zonas de potencia (carrera)</h2>
          <ZoneBars
            buckets={data.powerZoneBuckets}
            kind="power"
            title="Tiempo en zonas de potencia"
          />
          <p className={s.pie}>
            La actividad no trae zonas de potencia de carrera. Estas son{" "}
            <strong>estimadas</strong>: anclamos el modelo de zonas a tu mFTP de
            carrera medido ({data.model.mFtp} W) y contamos el tiempo real de tus
            streams.
          </p>
        </section>
      )}
    </>
  );
}

export default async function AnaliticaPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    metric?: string;
    sport?: string;
    picos?: string;
  }>;
}) {
  const athlete = await requireAthlete();
  const params = await searchParams;

  const metric = parseMetric(params.metric);
  const sport = parseSport(params.sport);
  const periodoPicos = leerPeriodoDePicos(params.picos);

  const discipline = sportToDisciplineKey(sport);

  const showCycling = sport === "ciclismo" || sport === "all";
  const showRunning = sport === "carrera" || sport === "all";

  return (
    /* `<Page>` en vez del `mx-auto w-full max-w-3xl px-4 py-6` de siempre.
     *
     * Esta ruta era de las que se AHOGABAN: 768px centrados dejaban 336px de
     * canalón muerto por lado a 1440, y dentro, hasta ocho tarjetas en una sola
     * columna. Lo que suelta `<Page>` se reparte de dos maneras distintas según
     * la pieza, y la distinción es la que manda en toda esta pantalla:
     *
     *  · Lo que es HTML —el reparto de tiempo en zonas, sus barras y su
     *    leyenda, los totales por disciplina— crece con el lienzo sin pagar
     *    nada. Ahí ancho es información: la barra apilada gana resolución y la
     *    leyenda pasa de dos columnas a tres.
     *  · Lo que es SVG NO. Todas las gráficas de aquí llevan viewBox y `w-full`
     *    sin `ResizeObserver`, así que no se ensanchan: se escalan enteras,
     *    altura y tipografía incluidas. Cada una lleva su techo de 760px y, en
     *    vez de dejar el resto de la tarjeta vacío, comparte fila con su pie o
     *    con su ficha de datos.
     *
     * Amanecer (2-nov-2026): el cielo detrás de la cabecera y cada bloque en
     * una tarjeta de vidrio. De 1024 para arriba, totales y zonas comparten
     * fila; las curvas y los modelos van a lo ancho (`s.ancha`).
     */
    <Pantalla entrada="escalonada">
      <Cielo>
        <Page>
          <EntradaEscalonada className={s.rejilla}>
            <div className={s.ancha}>
              {/* Estilo iPhone (20-dic): CTL, ATL y TSB de hoy en la cabecera. */}
              <TituloDeAnalitica>
                <Suspense fallback={null}>
                  <CifrasDeCarga athleteId={athlete.id} />
                </Suspense>
              </TituloDeAnalitica>
            </div>

            {/* Tu carga, lo primero (plan de intuitividad, P3), en su Suspense. */}
            <Revelado fallback={chartSkeleton}>
              <CargaSection athleteId={athlete.id} />
            </Revelado>

            {/* Totales — todo el histórico, así que difiere en Suspense */}
            <Revelado fallback={totalsSkeleton}>
              <TotalsSection athleteId={athlete.id} />
            </Revelado>

            {/* El tiempo en zonas, en su propio Suspense (14-nov-2026, carga): su
                lectura —y la de la última actividad, sin `?range=`— frenaba la
                pantalla entera, y las otras tres secciones no ARRANCABAN hasta
                que acabase. Ahora salen las cuatro a la vez. */}
            <Revelado fallback={zonasSkeleton}>
              <ZonasSection
                athleteId={athlete.id}
                rangeParam={params.range}
                metric={metric}
                sport={sport}
                discipline={discipline}
              />
            </Revelado>

            {/* Curvas de picos + modelo: el histórico entero, diferido en Suspense */}
            {(showCycling || showRunning) && (
              <Revelado fallback={chartSkeleton}>
                <PicosSection
                  athleteId={athlete.id}
                  periodo={periodoPicos}
                  mostrarBici={showCycling}
                  mostrarCarrera={showRunning}
                />
              </Revelado>
            )}

            {/* Potencia de carrera (Stryd) — se auto-oculta si no hay datos. */}
            {showRunning && (
              <Revelado fallback={chartSkeleton}>
                <RunPowerSection athleteId={athlete.id} />
              </Revelado>
            )}
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}


/**
 * «Tiempo en zonas»: sus lecturas (la última actividad, si no viene el periodo
 * en la URL, y los agregados de zonas) en su propio Suspense.
 */
async function ZonasSection({
  athleteId,
  rangeParam,
  metric,
  sport,
  discipline,
}: {
  athleteId: string;
  rangeParam: string | undefined;
  metric: ReturnType<typeof parseMetric>;
  sport: ReturnType<typeof parseSport>;
  discipline: ReturnType<typeof sportToDisciplineKey>;
}) {
  // Periodo: si viene explícito en la URL (el atleta tocó un chip, o es un
  // enlace compartido) se respeta tal cual — incluye "30" a propósito. Si
  // no viene (aterrizaje en frío en /analitica), se calcula el más corto
  // que SÍ contiene la última actividad conocida, en vez de asumir 30 y
  // enseñar la pantalla estrella de analítica vacía a cualquiera que lleve
  // más de un mes sin sincronizar. `lastActivityIso` solo se pide cuando
  // hace falta (coste: cero consultas extra si el rango ya viene en la URL,
  // una fila si no).
  const explicitRange = parseRangeParam(rangeParam);
  let lastActivity: Awaited<ReturnType<typeof fetchLastActivityIso>> | undefined;
  let range: RangeKey;
  if (explicitRange != null) {
    range = explicitRange;
  } else {
    lastActivity = await fetchLastActivityIso(athleteId);
    // Si la consulta falla, el periodo más amplio: es el que no esconde nada.
    range = pickDefaultTimeframe(lastActivity.ok ? lastActivity.iso : null);
  }

  // Fetch only zone aggregates eagerly — they are fast (aggregated counts, no streams).
  const lecturaZonas = await getZonesAggregateForAthlete(
    athleteId,
    range,
    metric as ZoneMetric,
    discipline,
  );
  const data = lecturaZonas.ok ? lecturaZonas.zonas : null;

  const notice = incompatibilityNotice(metric, sport);

  // Vacío honesto: si de verdad no hay NINGUNA actividad sincronizada (en
  // ningún periodo/deporte/métrica), lo decimos así en vez de sugerir
  // "cambia el filtro", que no arreglaría nada. Reutiliza la consulta de
  // arriba si ya se hizo (rango implícito); si el rango vino explícito y
  // aun así salió vacío, se pregunta ahora — una sola vez, y solo entonces.
  let neverSynced = false;
  if (data && data.activitiesIncluded === 0) {
    if (lastActivity === undefined) {
      lastActivity = await fetchLastActivityIso(athleteId);
    }
    // Solo se afirma «nunca has sincronizado» si la consulta lo ha DICHO; si
    // ha fallado, se queda el vacío genérico del filtro.
    neverSynced = lastActivity.ok && lastActivity.iso === null;
  }

  return (
    <section className={`vidrio relleno-tarjeta`} data-tour="analitica-zonas">
      {/* El margen del rótulo pasa a la fila: dentro, descentraba el «?» 6 px (B-17). */}
      <div className="mb-3 flex items-center gap-1">
        <h2 className="rotulo mb-0">Tiempo en zonas</h2>
        <AyudaDeTermino termino="zonas" />
      </div>

      <div className="mb-4">
        <ZonesAggregateControls current={{ range, metric, sport }} />
      </div>

      {/* Estilo iPhone (20-dic-2026): al cambiar de periodo, métrica o deporte
          (navegación a la misma ruta), lo viejo y lo nuevo se funden. Con la
          misma clave (un refresco), nada se mueve. */}
      <CambioDeContenido clave={`${range}-${metric}-${sport}`} nombre="zonas-resultado">
      <div>
      {/* Los vacíos, en una línea gris sin caja ni icono. */}
      {notice ? (
        <p className="text-sm text-[color:var(--color-fg-muted)]">{notice}</p>
      ) : !data ? (
        <p role="alert" className="text-sm text-[color:var(--color-danger-text)]">
          No se pudo leer tu tiempo en zonas. Prueba a recargar.
        </p>
      ) : data.activitiesIncluded === 0 ? (
        neverSynced ? (
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            {/* Sin reloj automático no llega nada solo (21-dic): a la subida del .FIT. */}
            Todavía no tienes ninguna actividad.{" "}
            <Link href="/actividades?subir=1" className="inline-flex min-h-11 items-center text-[color:var(--color-fg)] underline underline-offset-4">
              Subir actividad
            </Link>
          </p>
        ) : (
          // Una línea, como los demás vacíos de la tarjeta (B-19): los tres
          // párrafos que explicaban el porqué eran texto de relleno.
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Sin zonas en estas fechas. ¿Te falta alguna?{" "}
            <Link href="/actividades?subir=1" className="inline-flex min-h-11 items-center text-[color:var(--color-fg)] underline underline-offset-4">
              Subir actividad
            </Link>
          </p>
        )
      ) : (
        <>
          <ZonesAggregateChart data={data} metric={metric as ZoneMetric} />
          <p className={s.pie}>
            Calculado sobre {data.activitiesIncluded}{" "}
            {data.activitiesIncluded === 1 ? "actividad" : "actividades"}.
          </p>
        </>
      )}
      </div>
      </CambioDeContenido>
    </section>
  );
}

/**
 * Silueta de «Tiempo en zonas»: rótulo, controles y la barra con su leyenda.
 * Medida en el build de producción (14-nov-2026, 390/834/1440): la tarjeta
 * con el vacío de una línea mide 206-214 px; con la barra y su leyenda, más.
 * 300 px queda entre las dos para que ninguna empuje mucho al llegar.
 */
const zonasSkeleton = <Skeleton aria-hidden className="rounded-[var(--radius-tarjeta)] h-[300px] w-full" />;

export const metadata: Metadata = { title: "Analítica" };
