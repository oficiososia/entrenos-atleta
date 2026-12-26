import { SPORT_COLOR, SportIcon } from "@/components/icons/sport";
import type { AthleteDisciplineZones } from "@/lib/athlete/zones-queries";
import { ChipZona } from "@/components/ui/badge";
import { formatCyclingPower, formatPace } from "@/lib/format";
import { formatZoneRange, type DisciplineKind } from "@/lib/zones";
import { cn } from "@/lib/utils";
import { textoFijadoEl } from "@/lib/athlete/umbral-fijado-el";
import { CLASE_LISTA, CLASE_PIE, CLASE_ROTULO } from "@/components/cuenta/lista-de-ajustes";
import { zoneColor, zoneTextColor, zoneTintColor } from "@/lib/design/tokens";
import ajustes from "@/components/cuenta/ajustes.module.css";

import { ZonasPorDeporte } from "./zonas-por-deporte";
import z from "./zonas.module.css";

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
 *  · Los colores salen de `zoneColor`/`zoneFgColor` (`lib/design/tokens.ts`), vía `<ChipZona>`.
 *    Aquí NO se escribe un hex. Que la misma Z4 se vea del mismo verde en la
 *    app del entrenador y en la del atleta es el objetivo entero.
 *  · Los rangos salen de `formatZoneRange` (`lib/zones.ts`, espejo del
 *    entrenador). Este fichero no calcula nada.
 *  · Una disciplina sin umbral NO enseña una tabla vacía ni ceros: declara qué
 *    dato falta y lleva al campo del formulario de arriba que lo rellena. Un
 *    cero inventado es peor que un hueco declarado.
 *  · Con Amanecer (2-nov-2026), cada deporte en su tarjeta de vidrio; la tabla
 *    sigue densa, sin leyendas: chip de la zona (su color), qué es y el rango.
 */

interface DisciplineUi {
  name: string;
  /** `id` del input en `physiology-form.tsx` al que salta el enlace del hueco. */
  fieldId: string;
  /** Qué dato falta, en una frase. */
  missing: string;
  cta: string;
  /** Cabecera de la columna de valores (solo para lectores de pantalla). */
  valueHeader: string;
}

const UI: Record<DisciplineKind, DisciplineUi> = {
  natacion: {
    name: "Natación",
    fieldId: "css_swim",
    missing: "Falta tu CSS para traducir las zonas a ritmo.",
    cta: "Añadir mi CSS",
    valueHeader: "Ritmo",
  },
  ciclismo: {
    name: "Ciclismo",
    fieldId: "ftp_watts",
    missing: "Falta tu FTP para traducir las zonas a vatios.",
    cta: "Añadir mi FTP",
    valueHeader: "Potencia",
  },
  carrera: {
    name: "Carrera",
    fieldId: "threshold_pace",
    missing: "Falta tu ritmo umbral para traducir las zonas.",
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

/**
 * En bici mandan los VATIOS (es lo que marca el ciclo-computador) y los W/kg
 * van debajo en pequeño, porque es la moneda con la que planifica el
 * entrenador y conviene que el atleta reconozca las dos. Si no sabemos su peso
 * no hay W/kg: se enseñan los vatios y ya, en vez de perder la tabla entera.
 */
function rowsOf(d: AthleteDisciplineZones): Row[] {
  if (d.disciplineKind === "ciclismo") {
    // `zones` ya vienen en vatios (`unit: "W"`) con FTP en W; los W/kg son el
    // dato secundario (`wkgZones`, solo con peso). Sin vatios ni peso (ancla
    // de nivel en W/kg) `zones` trae W/kg y no hay nada debajo.
    return d.zones.map((z) => {
      const wkg = d.wkgZones.find((w) => w.zoneCode === z.zoneCode);
      return {
        code: z.zoneCode,
        label: z.label,
        value: formatZoneRange(z, "ciclismo"),
        aside: wkg ? formatZoneRange(wkg, "ciclismo") : null,
      };
    });
  }

  return d.zones.map((z) => ({
    code: z.zoneCode,
    label: z.label,
    value: formatZoneRange(z, d.disciplineKind),
    aside: null,
  }));
}

/**
 * Resumen del umbral del que salen estas zonas ("Umbral 1:10 /100m"). Si
 * sale de su NIVEL —su entrenador aún no le ha fijado uno propio— se dice:
 * es un ancla de catálogo, no una medición suya.
 */
function thresholdSummary(d: AthleteDisciplineZones): string | null {
  const resumen = thresholdValue(d);
  if (resumen == null) return null;
  return d.thresholdSource === "level" ? `${resumen} · de tu nivel` : resumen;
}

/**
 * «Fijado el 3 dic por tu entrenador», solo si el umbral es SUYO (fila en
 * `athlete_thresholds`, no el de su nivel) y hay fecha (`fijadoEl`, por
 * `discipline_id`: vacío mientras la migración no esté aplicada).
 */
function lineaFijadoEl(d: AthleteDisciplineZones, fijadoEl: Readonly<Record<number, string>>): string | null {
  if (d.thresholdSource !== "athlete") return null;
  return textoFijadoEl(fijadoEl[d.disciplineId]);
}

function thresholdValue(d: AthleteDisciplineZones): string | null {
  switch (d.disciplineKind) {
    case "natacion":
      return d.thresholdPaceSeconds != null
        ? `Umbral ${formatPace(d.thresholdPaceSeconds, "100m")}`
        : null;
    case "carrera":
      return d.thresholdPaceSeconds != null
        ? `Umbral ${formatPace(d.thresholdPaceSeconds, "km")}`
        : null;
    case "ciclismo": {
      if (d.thresholdCyclingWatts == null) return null;
      const wkg =
        d.wattsPerKg != null ? ` · ${formatCyclingPower(d.wattsPerKg)}` : "";
      return `FTP ${d.thresholdCyclingWatts} W${wkg}`;
    }
  }
}

export function ZonesTables({
  disciplines,
  fijadoEl = {},
}: {
  disciplines: AthleteDisciplineZones[];
  /** Cuándo fijó el entrenador cada umbral, por `discipline_id` (`leerUmbralesFijadosEl`). */
  fijadoEl?: Readonly<Record<number, string>>;
}) {
  if (disciplines.length === 0) return null;

  // En móvil se abre primero el primer deporte que ya tiene sus zonas.
  const inicial =
    disciplines.find((d) => d.zones.length > 0)?.disciplineKind ?? disciplines[0].disciplineKind;

  return (
    <section aria-labelledby="tus-zonas" className={ajustes.grupo}>
      <h2 id="tus-zonas" className={CLASE_ROTULO}>
        Tus zonas
      </h2>
      {/* Móvil y tablet: un deporte cada vez, con el selector. */}
      <div className={disciplines.length > 1 ? "lg:hidden" : undefined}>
        <ZonasPorDeporte
          inicial={inicial}
          deportes={disciplines.map((d) => ({
            id: d.disciplineKind,
            nombre: UI[d.disciplineKind].name,
            contenido: <DisciplineZones discipline={d} fijadoEl={lineaFijadoEl(d, fijadoEl)} />,
          }))}
        />
      </div>
      {/* Ordenador (estilo iPhone, 20-dic-2026, canvas «Zonas y umbrales ·
          1280»): UNA tabla, una columna por deporte con su umbral arriba. */}
      {disciplines.length > 1 ? <TablaPorDeporte disciplines={disciplines} fijadoEl={fijadoEl} /> : null}
      <p className={CLASE_PIE}>Nexo las calcula con tus umbrales. Si cambia uno, se recalculan solas.</p>
    </section>
  );
}

function TablaPorDeporte({
  disciplines,
  fijadoEl,
}: {
  disciplines: AthleteDisciplineZones[];
  fijadoEl: Readonly<Record<number, string>>;
}) {
  const filas = disciplines.map((d) => new Map(rowsOf(d).map((r) => [r.code, r])));
  const codigos: string[] = [];
  for (const d of disciplines) for (const z of d.zones) if (!codigos.includes(z.zoneCode)) codigos.push(z.zoneCode);
  return (
    <div className={cn(CLASE_LISTA, "max-lg:hidden")}>
      <table className="w-full table-fixed border-collapse text-[length:var(--fs-5)]">
        <caption className="sr-only">Tus zonas por deporte, con su rango</caption>
        <thead>
          <tr className="border-b border-[color:var(--color-border)]">
            <th scope="col" className="w-24 p-4 text-left align-bottom text-[length:var(--fs-3)] font-normal text-[color:var(--color-fg-subtle)]">
              Zona
            </th>
            {disciplines.map((d) => {
              const kind = d.disciplineKind;
              const umbral = thresholdSummary(d);
              const fijado = lineaFijadoEl(d, fijadoEl);
              return (
                <th
                  key={kind}
                  scope="col"
                  className="border-l border-[color:var(--color-border-subtle)] p-4 text-left align-top font-normal"
                >
                  <span className="flex items-center gap-2.5 text-[length:var(--fs-4-5)] font-bold text-[color:var(--color-fg)]">
                    <span className="grid size-[30px] place-items-center rounded-[9px] bg-[color:var(--color-surface-2)]" aria-hidden>
                      <SportIcon discipline={kind} className={cn("size-[17px]", SPORT_COLOR[kind])} aria-hidden />
                    </span>
                    {UI[kind].name}
                  </span>
                  <span className="cifra mt-1 block text-[1.5rem] leading-tight text-[color:var(--color-fg)]">
                    {umbral ?? "—"}
                  </span>
                  {fijado ? (
                    <span className="mt-0.5 block text-[length:var(--fs-2)] text-[color:var(--color-fg-subtle)]">{fijado}</span>
                  ) : null}
                  {!umbral ? (
                    <a href={`#${UI[kind].fieldId}`} className="text-[length:var(--fs-3)] text-[color:var(--color-acento-texto)] underline underline-offset-4">
                      {UI[kind].cta}
                    </a>
                  ) : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {codigos.map((code) => (
            <tr key={code} className="border-b border-[color:var(--color-border-subtle)] last:border-b-0">
              <th scope="row" className="px-4 py-3 text-left font-normal">
                <ChipZona zona={code} />
              </th>
              {filas.map((mapa, i) => {
                const r = mapa.get(code);
                return (
                  <td key={disciplines[i].disciplineKind} className="border-l border-[color:var(--color-border-subtle)] px-4 py-3 text-[color:var(--color-fg)]">
                    {r ? (
                      <>
                        {r.value}
                        {r.aside ? (
                          <span className="block text-[length:var(--fs-3)] text-[color:var(--color-fg-subtle)]">{r.aside}</span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-[color:var(--color-fg-subtle)]">—</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * «2:12–3:00 /100m» → la cifra fuerte y la unidad pequeña en gris, como en la
 * maqueta. Si el texto no acaba en una unidad conocida, se pinta tal cual.
 */
function ConUnidad({ texto }: { texto: string }) {
  const m = /^(.*\S)\s+(\/\S+|W|W\/kg)$/.exec(texto);
  if (!m) return <>{texto}</>;
  return (
    <>
      {m[1]}
      <i>{m[2]}</i>
    </>
  );
}

/**
 * Cuánto ocupa cada zona en la barra: su parte del rango, en la moneda en la
 * que crece el esfuerzo (vatios, o velocidad si el rango es un ritmo). Acotada:
 * la primera y la última zona son muy anchas y se comerían la barra.
 */
function pesosDeLaBarra(d: AthleteDisciplineZones): number[] {
  const anchos = d.zones.map((zona) =>
    d.disciplineKind === "ciclismo"
      ? Math.abs(zona.high - zona.low)
      : Math.abs(1 / zona.high - 1 / zona.low),
  );
  const validos = anchos.filter((a) => Number.isFinite(a) && a > 0).sort((a, b) => a - b);
  const mediana = validos[Math.floor(validos.length / 2)] ?? 1;
  return anchos.map((a) => (Number.isFinite(a) && a > 0 ? Math.min(2.2, Math.max(0.7, a / mediana)) : 1));
}

/**
 * Las zonas de un deporte, como en la maqueta (23-dic-2026): la barra de
 * colores y debajo una fila por zona, con su chip, su nombre y su rango. El
 * umbral del que salen va en el pie de la tarjeta.
 */
function DisciplineZones({
  discipline,
  fijadoEl,
}: {
  discipline: AthleteDisciplineZones;
  fijadoEl: string | null;
}) {
  const kind = discipline.disciplineKind;
  const ui = UI[kind];
  const rows = rowsOf(discipline);
  const summary = thresholdSummary(discipline);

  if (rows.length === 0) {
    return (
      <div className={CLASE_LISTA}>
        <p className={z.falta}>
          {ui.missing}{" "}
          <a href={`#${ui.fieldId}`} className="pulsable">
            {ui.cta}
          </a>
        </p>
      </div>
    );
  }

  const pesos = pesosDeLaBarra(discipline);

  return (
    <>
      <div className={z.barra} aria-hidden>
        {rows.map((r, i) => (
          <span key={r.code} style={{ flex: pesos[i], background: zoneColor(r.code), animationDelay: `${i * 40}ms` }} />
        ))}
      </div>
      <ul className={CLASE_LISTA} aria-label={`Zonas de ${ui.name.toLowerCase()}, con su rango`}>
        {rows.map((r) => (
          <li key={r.code} className={z.zona}>
            <span className={z.chip} style={{ backgroundColor: zoneTintColor(r.code), color: zoneTextColor(r.code) }}>
              {r.code.toUpperCase()}
            </span>
            <span className={z.nombre}>{r.label}</span>
            <span className={z.rango}>
              <ConUnidad texto={r.value} />
              {r.aside ? <small>{r.aside}</small> : null}
            </span>
          </li>
        ))}
      </ul>
      {summary ? (
        <p className={CLASE_PIE}>
          {summary}
          {fijadoEl ? ` · ${fijadoEl}` : ""}
        </p>
      ) : null}
    </>
  );
}
