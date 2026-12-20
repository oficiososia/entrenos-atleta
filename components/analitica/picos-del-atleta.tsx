"use client";

import * as React from "react";

import { formatNumber, formatPaceValue } from "@/lib/format";
import { SportIcon } from "@/components/icons/sport";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { CambioDeContenido } from "@/components/layout/transiciones";
import { GraficaDePicos, type SerieDePicos } from "@/components/analitica/grafica-de-picos";
import s from "@/components/analitica/analitica.module.css";
import { mejoresMarcas, type MarcaDelAtleta } from "@/lib/actividades/marcas-del-atleta";
import type { CurvaDePotencia } from "@/lib/actividades/curva-de-potencia";
import type { CurvaDeRitmo } from "@/lib/carga/picos-de-carrera";
import { VENTANAS_DE_PICOS_S } from "@/lib/actividades/mmp-guardada";
import { DISTANCIAS_DE_PICOS_M } from "@/lib/actividades/mejores-marcas";
import { marcasDelEje, marcasDeRitmo } from "@/lib/carga/ejes-de-grafica";
import {
  leerPeriodoDePicos,
  leyendaDePicos,
  NOMBRE_DE_PICOS,
  PERIODOS_DE_PICOS,
  rangoDePicos,
  type PeriodoDePicos,
} from "@/lib/actividades/periodos-de-picos";

/**
 * LAS CURVAS DE PICOS DEL ATLETA en /analitica — su curva de potencia de bici
 * (los mejores vatios de 5 s a 3 h) y su curva de ritmo de carrera (el mejor
 * tiempo de 400 m a maratón, pintado como ritmo), las MISMAS cuentas que la
 * pestaña «Carga» del entrenador (`entrenos-online/components/carga/picos-*`).
 *
 * Por defecto, el mejor histórico. «Temporada» y «90 días» pintan ese periodo
 * encima del histórico, en gris: lo de ahora contra lo mejor. El servidor manda
 * las curvas de los tres periodos (`getPicosForAthlete`), así que cambiar es
 * instantáneo; el periodo vive en la URL (`?picos=`) con `history.replaceState`.
 * El número exacto sale al pasar el ratón o el dedo (`ChartReadout`).
 *
 * Amanecer (2-nov-2026): todo va en UNA tarjeta de vidrio, «Tus mejores
 * marcas»: arriba la lista corta del histórico (`mejoresMarcas`, con el chip
 * «nueva» en las de los últimos 30 días) y debajo el selector y las curvas.
 *
 * Natación no tiene curva: ninguna fuente guarda el ritmo por distancia de un
 * nado. Lo pinta `app/(app)/analitica/page.tsx`.
 */

/* La curva de ahora en latón, el acento de Amanecer; el histórico, en gris. */
const PRINCIPAL = "var(--color-laton)";
const HISTORICO = "var(--color-fg-subtle)";

const MARCAS_POTENCIA = [
  { x: 5, etiqueta: "5 s" },
  { x: 60, etiqueta: "1 min" },
  { x: 300, etiqueta: "5 min" },
  { x: 1200, etiqueta: "20 min" },
  { x: 3600, etiqueta: "1 h" },
  { x: 10800, etiqueta: "3 h" },
];

const MARCAS_RITMO = [400, 1000, 5000, 10000, 21097, 42195];

/** «5 s», «2 min», «1,5 h». */
export function fmtDuracion(s: number): string {
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  return `${formatNumber(s / 3600, s % 3600 === 0 ? 0 : 1)} h`;
}

/** «400 m», «1 km», «21,1 km», «42,2 km». */
export function fmtDistancia(m: number): string {
  if (m === 21097) return "21,1 km";
  if (m === 42195) return "42,2 km";
  return m < 1000 ? `${m} m` : `${m / 1000} km`;
}

/** «3:42», «1:21:05». */
export function fmtTiempo(s: number): string {
  const t = Math.round(s);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const ss = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

function fmtDeltaPct(a: number, b: number): string {
  if (b <= 0 || a <= 0) return "—";
  const pct = Math.round(((a - b) / b) * 100);
  return pct === 0 ? "0 %" : `${pct > 0 ? "+" : "−"}${Math.abs(pct)} %`;
}

function fmtDeltaRitmo(a: number, b: number): string {
  const d = Math.round(a - b);
  return d === 0 ? "0 s/km" : `${d > 0 ? "+" : "−"}${Math.abs(d)} s/km`;
}

export interface PicosDeUnPeriodoCliente {
  potencia: CurvaDePotencia;
  ritmo: CurvaDeRitmo;
}

const FECHA_DE_MARCA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fechaDeMarca = (dia: string) => FECHA_DE_MARCA.format(new Date(`${dia}T00:00:00Z`)).replace(".", "");

/** La lista corta: una fila por marca, con su disciplina, su día y el chip «nueva». */
function ListaDeMarcas({ marcas }: { marcas: readonly MarcaDelAtleta[] }) {
  return (
    <ul className={s.marcas} data-testid="mejores-marcas">
      {marcas.map((m) => {
        const carrera = m.disciplina === "carrera";
        const clave = carrera ? `c${m.distanciaM}` : `b${m.duracionS}`;
        return (
          <li key={clave} className={s.marca}>
            <span className={s.disco} style={{ "--d": `var(--discipline-${m.disciplina})` } as React.CSSProperties}>
              <SportIcon discipline={m.disciplina} className="size-5" aria-hidden />
            </span>
            <span className={s.que}>
              {carrera ? fmtDistancia(m.distanciaM) : `${fmtDuracion(m.duracionS)} en bici`}
              {m.nueva ? <span className={s.nueva}>nueva</span> : null}
              {m.dia ? <span className={s.cuando}>{fechaDeMarca(m.dia)}</span> : null}
            </span>
            <b className={s.valor}>{carrera ? fmtTiempo(m.segundos) : `${formatNumber(m.vatios)} W`}</b>
          </li>
        );
      })}
    </ul>
  );
}

const NOMBRE_POTENCIA = "Potencia en bici";
const NOMBRE_RITMO = "Ritmo en carrera";

function CurvaPotencia({
  principal,
  historico,
  nombres,
  leyendas,
}: {
  principal: CurvaDePotencia;
  historico: CurvaDePotencia | null;
  nombres: { principal: string; historico: string };
  leyendas: { principal: string; historico: string };
}) {
  const deCurva = (c: CurvaDePotencia | null) =>
    new Map((c?.puntos ?? []).filter((p) => p.max_watts > 0).map((p) => [p.duration_s, p]));
  const a = deCurva(principal);
  const h = deCurva(historico);
  const xs = VENTANAS_DE_PICOS_S;
  const series: SerieDePicos[] = [
    {
      nombre: nombres.principal,
      leyenda: leyendas.principal,
      color: PRINCIPAL,
      valores: xs.map((x) => a.get(x)?.max_watts ?? null),
      dias: xs.map((x) => a.get(x)?.achieved_at ?? null),
    },
  ];
  if (historico && h.size > 0) {
    series.push({
      nombre: nombres.historico,
      leyenda: leyendas.historico,
      color: HISTORICO,
      valores: xs.map((x) => h.get(x)?.max_watts ?? null),
      dias: xs.map((x) => h.get(x)?.achieved_at ?? null),
    });
  }
  const max = Math.max(...series.flatMap((s) => s.valores.filter((v): v is number => v != null)));
  const eje = marcasDelEje(max, 4);
  return (
    <GraficaDePicos
      testId="picos-de-potencia"
      ariaLabel="Curva de potencia de bici"
      xs={xs}
      etiquetaX={fmtDuracion}
      marcasX={MARCAS_POTENCIA}
      series={series}
      eje={{ valores: eje.valores, min: 0, max: eje.tope, formato: (v) => `${formatNumber(v)} W` }}
      formatoValor={(v) => `${formatNumber(v)} W`}
      delta={fmtDeltaPct}
    />
  );
}

function CurvaRitmo({
  principal,
  historico,
  nombres,
  leyendas,
}: {
  principal: CurvaDeRitmo;
  historico: CurvaDeRitmo | null;
  nombres: { principal: string; historico: string };
  leyendas: { principal: string; historico: string };
}) {
  const xs = DISTANCIAS_DE_PICOS_M;
  const deCurva = (c: CurvaDeRitmo | null) =>
    new Map((c?.puntos ?? []).filter((p) => p.segundos != null).map((p) => [p.distancia_m, p]));
  // El ritmo (s/km) de cada distancia: más rápido, más arriba.
  const serie = (m: ReturnType<typeof deCurva>) => ({
    valores: xs.map((x) => {
      const t = m.get(x)?.segundos;
      return t != null ? t / (x / 1000) : null;
    }),
    dias: xs.map((x) => m.get(x)?.dia ?? null),
  });
  const a = deCurva(principal);
  const h = deCurva(historico);
  const series: SerieDePicos[] = [{ nombre: nombres.principal, leyenda: leyendas.principal, color: PRINCIPAL, ...serie(a) }];
  if (historico && h.size > 0) {
    series.push({ nombre: nombres.historico, leyenda: leyendas.historico, color: HISTORICO, ...serie(h) });
  }
  const todos = series.flatMap((s) => s.valores.filter((v): v is number => v != null));
  const eje = marcasDeRitmo(Math.min(...todos), Math.max(...todos));
  return (
    <GraficaDePicos
      testId="picos-de-ritmo"
      ariaLabel="Curva de ritmo de carrera"
      xs={xs}
      etiquetaX={fmtDistancia}
      marcasX={MARCAS_RITMO.map((x) => ({ x, etiqueta: fmtDistancia(x), soloAncho: x === 21097 }))}
      series={series}
      eje={{ valores: eje.valores, min: eje.desde, max: eje.hasta, invertido: true, formato: (v) => formatPaceValue(v) }}
      formatoValor={(v) => `${formatPaceValue(v)} /km`}
      delta={fmtDeltaRitmo}
    />
  );
}

export function PicosDelAtleta({
  hoy,
  inicial,
  porPeriodo,
  mostrarBici,
  mostrarCarrera,
}: {
  /** El «hoy» con que el servidor calculó los periodos. */
  hoy: string;
  /** El periodo de la URL al pintar en el servidor. */
  inicial: PeriodoDePicos;
  porPeriodo: Record<PeriodoDePicos, PicosDeUnPeriodoCliente>;
  mostrarBici: boolean;
  mostrarCarrera: boolean;
}) {
  const [periodo, setPeriodo] = React.useState<PeriodoDePicos>(inicial);

  const elegir = (p: PeriodoDePicos) => {
    setPeriodo(p);
    try {
      const url = new URL(window.location.href);
      if (p === "todo") url.searchParams.delete("picos");
      else url.searchParams.set("picos", p);
      window.history.replaceState(window.history.state, "", url);
    } catch {
      // Sin URL que tocar (pruebas): el periodo ya cambió en pantalla.
    }
  };

  // Si la URL cambia por fuera (atrás/adelante), la URL manda.
  React.useEffect(() => {
    const alVolver = () => setPeriodo(leerPeriodoDePicos(new URLSearchParams(window.location.search).get("picos") ?? undefined));
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);

  const actual = porPeriodo[periodo];
  const historico = periodo === "todo" ? null : porPeriodo.todo;
  const rango = rangoDePicos(periodo, hoy);
  const rangoTodo = rangoDePicos("todo", hoy);
  const nombres = { principal: NOMBRE_DE_PICOS[periodo].corto, historico: NOMBRE_DE_PICOS.todo.corto };
  const leyendas = (primera: string | null, primeraTodo: string | null) => ({
    principal: leyendaDePicos(rango, primera),
    historico: leyendaDePicos(rangoTodo, primeraTodo),
  });

  // Las que tienen curva van cada una con su gráfica; las que no, juntas en
  // UNA línea («Sin potencia en bici en este periodo»), sin filas de «—» ni
  // una caja vacía por curva.
  const biciConDatos = mostrarBici && actual.potencia.conPotencia > 0;
  const carreraConDatos = mostrarCarrera && actual.ritmo.conRitmo > 0;
  const sinDatos = [
    mostrarBici && !biciConDatos ? NOMBRE_POTENCIA : null,
    mostrarCarrera && !carreraConDatos ? NOMBRE_RITMO : null,
  ].filter((n): n is string => n != null);
  const hayAlgunaMarca =
    (mostrarBici && porPeriodo.todo.potencia.conPotencia > 0) ||
    (mostrarCarrera && porPeriodo.todo.ritmo.conRitmo > 0);

  const marcas = mejoresMarcas({
    potencia: porPeriodo.todo.potencia,
    ritmo: porPeriodo.todo.ritmo,
    hoy,
    bici: mostrarBici,
    carrera: mostrarCarrera,
  });

  // Sin una sola marca en todo el histórico, la tarjeta no sale: no hay nada
  // que enseñar y una tarjeta de huecos no dice nada.
  if (!hayAlgunaMarca) return null;

  return (
    <section className={`vidrio relleno-tarjeta ${s.ancha}`} aria-labelledby="mejores-marcas">
      <h2 id="mejores-marcas" className="rotulo">
        Tus mejores marcas
      </h2>
      {marcas.length > 0 && <ListaDeMarcas marcas={marcas} />}

      {/* 26-oct-2026: el selector de periodo manda sobre las dos curvas, que
          entran con el fundido común al cambiar. */}
      <SelectorSegmentado
        etiqueta="Periodo de las curvas"
        idPanel="picos"
        className={`mb-4 lg:max-w-md ${marcas.length > 0 ? "mt-5" : ""}`}
        opciones={PERIODOS_DE_PICOS.map((p) => ({ id: p, etiqueta: NOMBRE_DE_PICOS[p].corto }))}
        valor={periodo}
        onCambio={elegir}
      />

      {/* Estilo iPhone (20-dic-2026): fundido cruzado al cambiar de segmento. */}
      <CambioDeContenido clave={periodo} nombre="picos-panel">
      <div
        id={`picos-${periodo}`}
        role="tabpanel"
        aria-labelledby={`picos-tab-${periodo}`}
        className={s.curvas}
      >
        {biciConDatos ? (
          <div className="min-w-0">
            <h3 className={s.subtitulo}>{NOMBRE_POTENCIA}</h3>
            <CurvaPotencia
              principal={actual.potencia}
              historico={historico?.potencia ?? null}
              nombres={nombres}
              leyendas={leyendas(actual.potencia.primera, porPeriodo.todo.potencia.primera)}
            />
          </div>
        ) : null}

        {carreraConDatos ? (
          <div className="min-w-0">
            <h3 className={s.subtitulo}>{NOMBRE_RITMO}</h3>
            <CurvaRitmo
              principal={actual.ritmo}
              historico={historico?.ritmo ?? null}
              nombres={nombres}
              leyendas={leyendas(actual.ritmo.primera, porPeriodo.todo.ritmo.primera)}
            />
          </div>
        ) : null}

        {sinDatos.length > 0 && (
          <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
            Sin {sinDatos.map((n) => n.toLowerCase()).join(" ni ")} en este periodo.
          </p>
        )}
      </div>
      </CambioDeContenido>
    </section>
  );
}
