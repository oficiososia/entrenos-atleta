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
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { Page } from "@/components/layout/layouts";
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
 *
 * ── POR QUÉ ESTA PANTALLA NO LLEVA REJILLA (rediseño por ancho) ────────────
 * El calendario era una de las TRES rutas de la «enfermedad A» del informe:
 * `.screen` no tenía `max-width` en ninguna parte, así que a 1920px las siete
 * columnas se repartían 1870px y salían celdas de 268×56 —4,8:1— con un número
 * de 11px dentro. `<Page>` le pone el freno que le faltaba: tope de 1440px,
 * centrado, y de 640 para arriba el relleno lateral que crece 24 → 32.
 *
 * Y se queda AHÍ, sin `<Deck>` ni `<MainAside>`, que es la decisión que hay
 * que justificar porque la tentación es evidente —la leyenda parece un
 * acompañante de manual—. La cuenta lo desaconseja: la columna principal de un
 * `<MainAside>` a 1440 de ventana mide 741px, y meter ahí las siete columnas
 * del mes devolvería celdas de ~102px, MÁS ESTRECHAS que las de hoy en tablet.
 * El mes es una rejilla de siete columnas por definición; encajarlo dentro de
 * otra rejilla es quitarle el ancho que este rediseño existe para darle. La
 * leyenda es una tira de píldoras que envuelve sola y no necesita columna.
 *
 * Lo que sí cambia de fondo en escritorio es la CELDA, y eso vive donde tiene
 * que vivir: en `month-grid.tsx` (el par 3/4 de marcas) y en
 * `calendario.module.css` (la ficha con el nombre del entreno dentro, y los
 * 96px de fila que la sostienen). Aquí no hay ni una medida.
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
  const next = await fetchNextScheduledDate(monthRange(year, month).last);

  // Un fallo de consulta no es «tu coach aún no ha programado nada».
  if (!next.ok) {
    return <LecturaFallida titulo="No hemos podido comprobar tus próximos entrenos" />;
  }

  const nextIso = next.iso;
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
    /* `<Page className={styles.screen}>` y no un `<Page>` con el div dentro:
       envolverlo dejaría el `padding` de las dos cajas sumándose (12 + 16 a
       los lados en móvil) y la captura de 390px ya no sería la de la línea
       base. Es el «error típico» que `PRIMITIVAS.md` §2 avisa: se SUSTITUYE el
       envoltorio, no se envuelve. `.screen` conserva la columna flex y su
       relleno de móvil, clavado en la media query del final de su fichero. */
    <Page className={styles.screen}>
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
    </Page>
  );
}
