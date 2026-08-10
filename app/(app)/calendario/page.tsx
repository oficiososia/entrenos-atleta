import Link from "next/link";
import {
  CalendarCheck2,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  buildMonthGrid,
  fetchCalendarMonthOrThrow,
  monthRange,
  type CalendarMonth,
} from "@/lib/athlete/calendar";
import { fetchNextScheduledDate } from "@/lib/athlete/queries";
import { CalendarLoadError } from "@/components/calendario/calendar-load-error";
import { Legend } from "@/components/calendario/legend";
import { MonthGrid } from "@/components/calendario/month-grid";
import {
  MONTH_NAMES,
  nextYm,
  pad2,
  prevYm,
} from "@/components/calendario/labels";
import { EmptyState } from "@/components/ui/empty-state";
import styles from "@/components/calendario/calendario.module.css";

/**
 * Pantalla «Calendario» — port de la pantalla `cal` del diseño
 * (`diseno/AtletaAppFull.dc.html`, variante `agenda`).
 *
 * ── QUÉ CAMBIA Y QUÉ NO ────────────────────────────────────────────────────
 * Esto es un REDISEÑO: la lógica no se toca. `buildMonthGrid` y el mes que
 * viene de `lib/athlete/calendar.ts` se usan tal cual, y aquí no hay ni una
 * regla de cumplimiento, ni un total, ni una fecha calculada a mano.
 *
 * Lo que se va:
 *  · la COLUMNA «Semana» (octava columna con totales y sparkline). En 375px se
 *    comía 96 de los 343px útiles y dejaba los siete días a ~35px. El diseño
 *    no la tiene; los siete días reparten TODO el ancho.
 *  · las mini-tarjetas dentro de la celda (título + perfil + tiempos). Eran lo
 *    que desbordaba: la celda medía 120px de alto y el contenido pedía más, de
 *    ahí los «1h», «52», «4h 0min» cortados por abajo. El detalle vive en
 *    `/calendario/dia/[date]`, a un toque de distancia.
 *
 * ── ERROR ≠ VACÍO ──────────────────────────────────────────────────────────
 * Se llama a `fetchCalendarMonthOrThrow`, no a la variante tolerante: esa
 * devuelve un mes VÁLIDO PERO VACÍO cuando la consulta se cae, y entonces «se
 * cayó la base de datos» y «no tienes nada» serían el mismo píxel. Con la
 * variante que lanza, el fallo llega hasta aquí y se pinta como fallo (borde
 * rojo, motivo y reintento), nunca como un mes en blanco.
 */

function parseYm(input: string | undefined): { year: number; month: number } {
  const now = new Date();
  if (!input) return { year: now.getFullYear(), month: now.getMonth() + 1 };
  const m = /^(\d{4})-(\d{2})$/.exec(input);
  if (!m) return { year: now.getFullYear(), month: now.getMonth() + 1 };
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || mo < 1 || mo > 12) {
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
  return { year: y, month: mo };
}

/**
 * Mes sin nada que enseñar. Son DOS situaciones distintas que durante mucho
 * tiempo se contaron como una: a un atleta con el plan entero montado —pero
 * que arranca en septiembre— se le decía en agosto que su entrenador no había
 * programado nada. Si hay entrenos por delante se dice CUÁNDO y se ofrece el
 * salto a ese mes, que además le ahorra ir pinchando la flecha a ciegas.
 *
 * Va DEBAJO de la rejilla, no en su lugar: el mes se sigue viendo entero, con
 * el día de hoy marcado. Sustituirlo por una tarjeta dejaba al atleta sin la
 * pantalla a la que había entrado.
 */
async function EmptyMonth({ year, month }: { year: number; month: number }) {
  // Último día real del mes visible: buscamos el primer entreno POSTERIOR.
  const nextIso = await fetchNextScheduledDate(monthRange(year, month).last);

  if (!nextIso) {
    return (
      <EmptyState
        icon={<CalendarX2 className="size-6" aria-hidden />}
        title={`Sin entrenos en ${MONTH_NAMES[month - 1]}`}
        description="Tu coach aún no ha programado entrenos para este mes y no hay actividades sincronizadas."
      />
    );
  }

  const [ny, nm, nd] = nextIso.split("-").map(Number);
  return (
    <EmptyState
      icon={<CalendarCheck2 className="size-6" aria-hidden />}
      title={`Sin entrenos en ${MONTH_NAMES[month - 1]}`}
      description={`Tu plan continúa el ${nd} de ${MONTH_NAMES[nm - 1]}${ny !== year ? ` de ${ny}` : ""}. Este mes no tienes nada programado.`}
      action={
        <Link
          href={`/calendario?ym=${nextIso.slice(0, 7)}`}
          className={styles.secondary}
        >
          Ir a {MONTH_NAMES[nm - 1]}
        </Link>
      }
    />
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ ym?: string }>;
}) {
  const params = await searchParams;
  const { year, month } = parseYm(params.ym);
  const { rows } = buildMonthGrid(year, month);
  const monthPrefix = `${year}-${pad2(month)}`;
  const monthLabel = `${MONTH_NAMES[month - 1]} de ${year}`;

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  let data: CalendarMonth | null = null;
  let failure: string | null = null;
  try {
    data = await fetchCalendarMonthOrThrow(year, month);
  } catch (e) {
    failure = e instanceof Error ? e.message : String(e);
  }

  const monthHasAny =
    data != null &&
    Array.from(data.days.values()).some(
      (d) => d.assignments.length > 0 || d.loose_activities.length > 0,
    );

  return (
    <div className={styles.screen}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <span className={styles.kicker}>Calendario</span>
          <h1 className={styles.h1}>
            {MONTH_NAMES[month - 1]} <span className={styles.year}>{year}</span>
          </h1>
        </div>
        {/* Las flechas del prototipo son `<span>` sin `onClick`. Aquí son
            enlaces a `/calendario?ym=…`: cambian de mes de verdad, funcionan
            con teclado y sin JS, y miden 44px en vez de los 36 del diseño. */}
        <nav className={styles.monthNav} aria-label="Cambiar de mes">
          <Link
            href={`/calendario?ym=${prevYm(year, month)}`}
            className={styles.navBtn}
            aria-label={`Mes anterior: ${MONTH_NAMES[(month + 10) % 12]}`}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
          {/* Aquí había un botón «Hoy». No está en el diseño y además SOBRA:
              la pestaña «Calendario» de la barra inferior ya apunta a
              `/calendario` sin `ym`, o sea al mes en curso. Un segundo control
              para lo mismo solo servía para robarle ancho al título, que en
              «septiembre 2026» ya se parte en dos líneas. */}
          <Link
            href={`/calendario?ym=${nextYm(year, month)}`}
            className={styles.navBtn}
            aria-label={`Mes siguiente: ${MONTH_NAMES[month % 12]}`}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </nav>
      </header>

      {data == null ? (
        <CalendarLoadError
          detail={failure ?? undefined}
          monthLabel={monthLabel}
        />
      ) : (
        <>
          <MonthGrid
            rows={rows}
            monthPrefix={monthPrefix}
            days={data.days}
            todayIso={todayIso}
          />
          {!monthHasAny && (
            <div className={styles.note}>
              <EmptyMonth year={year} month={month} />
            </div>
          )}
          <Legend />
        </>
      )}
    </div>
  );
}
