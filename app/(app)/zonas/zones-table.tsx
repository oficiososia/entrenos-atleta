import { Gauge } from "lucide-react";

import { SPORT_BG, SPORT_COLOR, SportIcon } from "@/components/icons/sport";
import { Deck } from "@/components/layout/layouts";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { AthleteDisciplineZones } from "@/lib/athlete/zones-queries";
import { zoneColor, zoneFgColor } from "@/lib/design/tokens";
import { formatCyclingPower, formatPace } from "@/lib/format";
import { formatZoneRange, type DisciplineKind, type ZoneRange } from "@/lib/zones";
import { cn } from "@/lib/utils";

/**
 * La traducción de "Z4" a un número que el atleta pueda ejecutar.
 *
 * Esta pantalla se llamaba «Zonas y umbrales» y no enseñaba ni una zona: solo
 * pedía umbrales. El entrenador prescribe "8x100 @ Z4" y el atleta no tenía
 * NINGUNA forma de saber a qué ritmo, vatios o pulso corresponde eso.
 *
 * Va DEBAJO del formulario a propósito: se lee de arriba abajo como causa →
 * efecto. Metes tu umbral, ves tus zonas.
 *
 * Reglas que sigue esta tabla:
 *  · Los colores salen de `zoneColor`/`zoneFgColor` (`lib/design/tokens.ts`).
 *    Aquí NO se escribe un hex. Que la misma Z4 se vea del mismo verde en la
 *    app del entrenador y en la del atleta es el objetivo entero.
 *  · Los rangos salen de `formatZoneRange` (`lib/zones.ts`, espejo del
 *    entrenador). Este fichero no calcula nada.
 *  · Una disciplina sin umbral NO enseña una tabla vacía ni ceros: declara qué
 *    dato falta y lleva al campo del formulario de arriba que lo rellena. Un
 *    cero inventado es peor que un hueco declarado.
 */

interface DisciplineUi {
  name: string;
  /** `id` del input en `physiology-form.tsx` al que salta el enlace del hueco. */
  fieldId: string;
  /** Qué dato falta, en palabras del atleta. */
  missingTitle: string;
  missingBody: string;
  cta: string;
  /** Cabecera de la columna de valores. */
  valueHeader: string;
}

const UI: Record<DisciplineKind, DisciplineUi> = {
  natacion: {
    name: "Natación",
    fieldId: "css_swim",
    missingTitle: "Aún no sabemos a qué ritmo nadas",
    missingBody:
      "Cuando tu entrenador te ponga un Z4 en la piscina, necesitamos tu CSS para decirte a cuánto va ese Z4 por cada 100 m.",
    cta: "Añadir mi CSS",
    valueHeader: "Ritmo",
  },
  ciclismo: {
    name: "Ciclismo",
    fieldId: "ftp_watts",
    missingTitle: "Aún no sabemos a qué vatios ruedas",
    missingBody:
      "Con tu FTP traducimos cada zona a los vatios que marca tu ciclo-computador.",
    cta: "Añadir mi FTP",
    valueHeader: "Potencia",
  },
  carrera: {
    name: "Carrera",
    fieldId: "threshold_pace",
    missingTitle: "Aún no sabemos a qué ritmo corres",
    missingBody:
      "Con tu ritmo umbral traducimos cada zona a un ritmo por kilómetro.",
    cta: "Añadir mi ritmo umbral",
    valueHeader: "Ritmo",
  },
};

/** Una fila pintable de la tabla. */
interface Row {
  code: string;
  label: string;
  /** El rango en la unidad que el atleta EJECUTA. */
  value: string;
  /** La misma zona en la moneda con la que el entrenador planifica (W/kg). */
  aside: string | null;
}

/** Vatios absolutos de un rango: "235–263 W". */
function formatWattRange(range: ZoneRange): string {
  return `${Math.round(range.low)}–${Math.round(range.high)} W`;
}

/**
 * En bici mandan los VATIOS (es lo que marca el ciclo-computador) y los W/kg
 * van debajo en pequeño, porque es la moneda con la que planifica el
 * entrenador y conviene que el atleta reconozca las dos. Si no sabemos su peso
 * no hay W/kg: se enseñan los vatios y ya, en vez de perder la tabla entera.
 */
function rowsOf(d: AthleteDisciplineZones): Row[] {
  if (d.disciplineKind === "ciclismo") {
    if (d.wattZones.length > 0) {
      return d.wattZones.map((z, i) => ({
        code: z.zoneCode,
        label: z.label,
        value: formatWattRange(z),
        aside: d.zones[i] ? formatZoneRange(d.zones[i], "ciclismo") : null,
      }));
    }
    // Sin FTP en vatios pero con W/kg (no pasa hoy, pero el tipo lo permite).
    return d.zones.map((z) => ({
      code: z.zoneCode,
      label: z.label,
      value: formatZoneRange(z, "ciclismo"),
      aside: null,
    }));
  }

  return d.zones.map((z) => ({
    code: z.zoneCode,
    label: z.label,
    value: formatZoneRange(z, d.disciplineKind),
    aside: null,
  }));
}

/**
 * Resumen del umbral del que salen estas zonas ("umbral 1:10 /100m"). Si
 * sale de su NIVEL —su entrenador aún no le ha fijado uno propio— se dice:
 * es un ancla de catálogo, no una medición suya.
 */
function thresholdSummary(d: AthleteDisciplineZones): string | null {
  const resumen = thresholdValue(d);
  if (resumen == null) return null;
  return d.thresholdSource === "level" ? `${resumen} · de tu nivel` : resumen;
}

function thresholdValue(d: AthleteDisciplineZones): string | null {
  switch (d.disciplineKind) {
    case "natacion":
      return d.thresholdPaceSeconds != null
        ? `umbral ${formatPace(d.thresholdPaceSeconds, "100m")}`
        : null;
    case "carrera":
      return d.thresholdPaceSeconds != null
        ? `umbral ${formatPace(d.thresholdPaceSeconds, "km")}`
        : null;
    case "ciclismo": {
      if (d.thresholdWatts == null) return null;
      const wkg =
        d.thresholdCyclingDecimal != null
          ? ` · ${formatCyclingPower(d.thresholdCyclingDecimal)}`
          : "";
      return `FTP ${d.thresholdWatts} W${wkg}`;
    }
  }
}

export function ZonesTables({
  disciplines,
}: {
  disciplines: AthleteDisciplineZones[];
}) {
  if (disciplines.length === 0) return null;

  return (
    <section className="mt-6 flex flex-col gap-3">
      <header className="flex items-center gap-2">
        <Gauge
          className="size-4 text-[color:var(--color-fg-muted)]"
          aria-hidden
        />
        <h2 className="text-sm font-semibold text-[color:var(--color-fg)]">
          Tus zonas Z1–Z8
        </h2>
      </header>
      {/* 60ch. A 1440px esta frase cabía entera en una línea de 1136px, o sea
          ~110 caracteres, veinte por encima del techo del contrato. Como la de
          la cabecera de la página, el tope entra en `sm:`: el escalón que hace
          daño es tablet, y a 390px el texto ya solo dispone de 358px. */}
      <p className="-mt-1 text-xs text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
        Lo que significa cada zona que te prescribe tu entrenador, traducido a
        tus números con los umbrales de arriba.
      </p>

      {/* Las TRES tablas son idénticas en estructura —mismo encabezado de
          disciplina, mismas tres columnas, mismas ocho filas Z1–Z8— y hasta
          ahora iban apiladas una debajo de otra. Es el caso de manual de
          `<Deck>`: tarjetas iguales. Medido con la barra lateral descontada, a
          1440px de ventana salen las tres en fila, a 363px cada una, y el
          atleta puede comparar de un vistazo a qué ritmo nada, a qué vatios
          rueda y a qué ritmo corre su Z4 — que es exactamente la pregunta que
          se hace quien entra aquí, y que antes obligaba a scrollear 1.200px
          para responderla.

          A 390px NO se mueve un píxel: `<Deck>` en móvil es una columna con
          hueco de 12px, que es el `gap-3` que la sección ya tenía.

          EL `self-start` DE CADA TARJETA, que es lo que faltaba: una casilla de
          rejilla se estira por defecto (`align-items: stretch`) hasta igualar
          la altura de la más alta de su fila. Ciclismo lleva los W/kg debajo de
          los vatios en cada una de sus ocho filas, así que mide 527,91px;
          Natación y Carrera piden ~398 y se estiraban a esos mismos 527,91,
          arrastrando ~130px de blanco DENTRO de su borde y por debajo de la
          última zona. Una tarjeta con un tercio de aire al pie no se lee como
          una tarjeta bien alineada: se lee como una tarjeta a la que le falta
          algo. Y el CONTRATO §2 bis lo llama traicionar la densidad: el ancho
          ganado se convierte en aire.

          Va en cada tarjeta y no como `items-start` en el `<Deck>` a propósito:
          el `<Deck>` es del marco y una ruta no le cambia el comportamiento
          desde fuera. Cada casilla decide si quiere estirarse; ésta no quiere.
          En móvil no toca nada, porque con una sola columna cada fila tiene una
          única casilla y no hay altura ajena que igualar. */}
      <Deck>
        {disciplines.map((d) => (
          <DisciplineZones key={d.disciplineId} discipline={d} />
        ))}
      </Deck>
    </section>
  );
}

function DisciplineZones({
  discipline,
}: {
  discipline: AthleteDisciplineZones;
}) {
  const kind = discipline.disciplineKind;
  const ui = UI[kind];
  const rows = rowsOf(discipline);
  const summary = thresholdSummary(discipline);

  return (
    <Card className="self-start">
      <div className="flex items-center justify-between gap-3 p-4 pb-3 sm:p-5 sm:pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              SPORT_BG[kind],
            )}
          >
            <SportIcon
              discipline={kind}
              className={cn("size-4", SPORT_COLOR[kind])}
              aria-hidden
            />
          </span>
          <h3 className="truncate text-sm font-semibold text-[color:var(--color-fg)]">
            {ui.name}
          </h3>
        </div>
        {summary && (
          <span className="shrink-0 text-xs tabular-nums text-[color:var(--color-fg-subtle)]">
            {summary}
          </span>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="p-4 pt-0 sm:p-5 sm:pt-0">
          <EmptyState
            className="px-4 py-6"
            icon={
              <SportIcon discipline={kind} className="size-5" aria-hidden />
            }
            title={ui.missingTitle}
            description={ui.missingBody}
            action={
              <a
                href={`#${ui.fieldId}`}
                className="inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-4 text-sm font-medium text-[color:var(--color-fg)] transition-colors hover:bg-[color:var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-brand)] lg:h-9"
              >
                {ui.cta}
              </a>
            }
          />
        </div>
      ) : (
        /* Si algo desborda, scrollea ESTE contenedor — nunca la página.
         *
         * El informe de auditoría marcó este `overflow-x-auto` como peso
         * muerto, y lo era mientras la tabla ocupaba una columna de 672px.
         * Desde que las tres van en `<Deck>` ha dejado de serlo: la columna
         * más ESTRECHA del reparto son 288px (ventana de 640, dos columnas),
         * que descontado el relleno de la tarjeta deja 256px para tres
         * columnas de las que una —la del valor— lleva `whitespace-nowrap`
         * porque «1:28–1:35 /100m» partido por la mitad no se lee. Ahí el
         * desbordamiento es posible, y sin este contenedor lo pagaría la
         * página entera con una barra horizontal. Se queda, y ahora con
         * motivo. */
        <div className="overflow-x-auto px-4 pb-4 sm:px-5 sm:pb-5">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">
              Zonas de {ui.name.toLowerCase()} con su rango
            </caption>
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
                <th scope="col" className="pb-1.5 pr-2 text-left font-medium">
                  Zona
                </th>
                <th scope="col" className="pb-1.5 pr-2 text-left font-medium">
                  Qué es
                </th>
                <th scope="col" className="pb-1.5 text-right font-medium">
                  {ui.valueHeader}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.code}
                  className="border-t border-[color:var(--color-border-subtle)]"
                >
                  <td className="py-2 pr-2 align-middle">
                    <span
                      className="inline-flex min-w-8 items-center justify-center rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums"
                      style={{
                        backgroundColor: zoneColor(r.code),
                        color: zoneFgColor(r.code),
                      }}
                    >
                      {r.code}
                    </span>
                  </td>
                  <td className="py-2 pr-2 align-middle text-[color:var(--color-fg-muted)]">
                    {r.label}
                  </td>
                  <td className="py-2 text-right align-middle whitespace-nowrap tabular-nums text-[color:var(--color-fg)]">
                    {r.value}
                    {r.aside && (
                      <span className="block text-[11px] text-[color:var(--color-fg-subtle)]">
                        {r.aside}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
