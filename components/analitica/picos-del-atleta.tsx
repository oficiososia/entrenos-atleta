"use client";

import * as React from "react";

import { formatNumber, formatPaceValue } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { GraficaDePicos, type SerieDePicos } from "@/components/analitica/grafica-de-picos";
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
 * Natación no tiene curva: ninguna fuente guarda el ritmo por distancia de un
 * nado. Lo pinta `app/(app)/analitica/page.tsx`.
 */

const PRINCIPAL = "var(--color-brand)";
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

const H2 =
  "mb-3 flex items-center gap-2 text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]";
const H3 = "mb-2 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]";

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
  // UNA tarjeta de líneas «Potencia en bici —», sin una caja vacía por curva.
  const biciConDatos = mostrarBici && actual.potencia.conPotencia > 0;
  const carreraConDatos = mostrarCarrera && actual.ritmo.conRitmo > 0;
  const sinDatos = [
    mostrarBici && !biciConDatos ? NOMBRE_POTENCIA : null,
    mostrarCarrera && !carreraConDatos ? NOMBRE_RITMO : null,
  ].filter((n): n is string => n != null);
  // Sin nada en todo el histórico no hay periodo que elegir.
  const hayAlgunaMarca =
    (mostrarBici && porPeriodo.todo.potencia.conPotencia > 0) ||
    (mostrarCarrera && porPeriodo.todo.ritmo.conRitmo > 0);

  return (
    <section className="mb-6" aria-labelledby="mejores-marcas">
      {/* 26-oct-2026: el selector de periodo va bajo su título y manda sobre
          las dos curvas, que entran con el fundido común al cambiar. */}
      <h2 id="mejores-marcas" className={H2}>
        Mejores marcas
      </h2>
      {hayAlgunaMarca && (
        <SelectorSegmentado
          etiqueta="Periodo de las curvas"
          idPanel="picos"
          className="mb-4 lg:max-w-md"
          opciones={PERIODOS_DE_PICOS.map((p) => ({ id: p, etiqueta: NOMBRE_DE_PICOS[p].corto }))}
          valor={periodo}
          onCambio={elegir}
        />
      )}

      <div
        key={periodo}
        id={`picos-${periodo}`}
        role={hayAlgunaMarca ? "tabpanel" : undefined}
        aria-labelledby={hayAlgunaMarca ? `picos-tab-${periodo}` : undefined}
        className="aparecer flex flex-col gap-6"
      >
        {biciConDatos ? (
          <div>
            <h3 className={H3}>{NOMBRE_POTENCIA}</h3>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <CurvaPotencia
                  principal={actual.potencia}
                  historico={historico?.potencia ?? null}
                  nombres={nombres}
                  leyendas={leyendas(actual.potencia.primera, porPeriodo.todo.potencia.primera)}
                />
              </CardContent>
            </Card>
          </div>
        ) : null}

        {carreraConDatos ? (
          <div>
            <h3 className={H3}>{NOMBRE_RITMO}</h3>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <CurvaRitmo
                  principal={actual.ritmo}
                  historico={historico?.ritmo ?? null}
                  nombres={nombres}
                  leyendas={leyendas(actual.ritmo.primera, porPeriodo.todo.ritmo.primera)}
                />
              </CardContent>
            </Card>
          </div>
        ) : null}

        {sinDatos.length > 0 && (
          <Card className="lg:max-w-md">
            <dl className="[&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)]">
              {sinDatos.map((nombre) => (
                <div key={nombre} className="flex items-center justify-between gap-3 px-4 py-3">
                  <dt className="text-[length:var(--fs-4)] text-[color:var(--color-fg)]">{nombre}</dt>
                  <dd className="text-[length:var(--fs-4)] text-[color:var(--color-fg-subtle)]">
                    <span aria-hidden>—</span>
                    <span className="sr-only">sin datos en este periodo</span>
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        )}
      </div>
    </section>
  );
}
