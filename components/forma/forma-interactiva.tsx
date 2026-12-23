"use client";

import { useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { CambioDeContenido } from "@/components/layout/transiciones";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";

import {
  comoVaLaFrescura,
  conSigno,
  fechaCorta,
  graficaDeForma,
  puntoMasCercano,
  type OpcionesDeGrafica,
  type PuntoDeLaPmc,
} from "./forma";
import { TarjetaDeForma } from "./tarjeta-de-forma";
import s from "./forma-interactiva.module.css";

/**
 * LA FORMA CON RANGO Y LECTURA BAJO EL DEDO (Analítica, 23-dic-2026): la
 * misma tarjeta que «Hoy» (`TarjetaDeForma`), con dos cosas más.
 *
 *  · EL RANGO: 6 semanas · 3 meses · Año, en el segmentado de la casa. La
 *    serie llega entera (un año) y aquí solo se recorta: cambiar de rango no
 *    pide nada al servidor. Un año se dibuja con 96 puntos (a 320 px, de 365
 *    sobran tres de cada cuatro) y su eje rotula los trimestres.
 *  · LA LECTURA: el lienzo es un deslizador. Apretando y arrastrando (o
 *    pasando el ratón) la cifra grande, la leyenda y las tres filas pasan a
 *    ser las de ese día, con un cursor en la gráfica; al soltar vuelve a hoy.
 *    Con teclado: flechas (un día), Re Pág / Av Pág (una semana), Inicio y
 *    Fin; Escape o salir del foco vuelve a hoy. El arrastre vertical sigue
 *    siendo de la página (`touch-action: pan-y`).
 *
 * Quien acaba de empezar ve la línea solo en sus días, a la derecha, y el
 * aviso de que con menos de 6 semanas la forma es orientativa.
 *
 * Sin dos días de datos no pinta nada (`null`): la pantalla decide qué decir.
 */

export type RangoDeForma = "6s" | "3m" | "ano";

const RANGOS: readonly { id: RangoDeForma; etiqueta: string }[] = [
  { id: "6s", etiqueta: "6 semanas" },
  { id: "3m", etiqueta: "3 meses" },
  { id: "ano", etiqueta: "Año" },
];

const OPCIONES: Record<RangoDeForma, OpcionesDeGrafica> = {
  "6s": { dias: 42, arranque: true },
  "3m": { dias: 90, eje: "meses", arranque: true },
  ano: { dias: 365, maxPuntos: 96, eje: "trimestres", arranque: true },
};

/** Días de datos por debajo de los cuales la forma se avisa como orientativa. */
const DIAS_FIABLES = 42;

export function FormaInteractiva({
  serie,
  claseDeTarjeta,
  className,
}: {
  /** La PMC diaria, en orden y hasta hoy; el año entero si se quiere el rango «Año». */
  serie: readonly PuntoDeLaPmc[];
  /** Para la tarjeta (los colores de quien la pinta), no para moverla. */
  claseDeTarjeta?: string;
  className?: string;
}) {
  const idPanel = `forma${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [rango, setRango] = useState<RangoDeForma>("6s");
  const [elegido, setElegido] = useState<number | null>(null);
  const apretado = useRef(false);

  const g = useMemo(() => graficaDeForma(serie, OPCIONES[rango]), [serie, rango]);
  // Cuántos días lleva con carga: del primero con algo a hoy.
  const diasConDatos = useMemo(() => {
    const primero = serie.findIndex((p) => p.ctl !== 0 || p.atl !== 0);
    return primero < 0 ? 0 : serie.length - primero;
  }, [serie]);

  if (!g) return null;

  const ultimo = g.puntos.length - 1;
  const indice = elegido == null ? null : Math.min(elegido, ultimo);
  const punto = indice == null ? null : g.puntos[indice];
  const orientativa = diasConDatos < DIAS_FIABLES;
  const hueco = g.inicio / g.ancho;

  const elegir = (i: number | null) => setElegido((antes) => (antes === i ? antes : i));
  const desdeElDedo = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    if (caja.width === 0) return;
    elegir(puntoMasCercano(g.puntos, ((e.clientX - caja.left) / caja.width) * g.ancho));
  };

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const desde = indice ?? ultimo;
    const a: Record<string, number> = {
      ArrowLeft: desde - 1,
      ArrowDown: desde - 1,
      ArrowRight: desde + 1,
      ArrowUp: desde + 1,
      PageDown: desde - 7,
      PageUp: desde + 7,
      Home: 0,
      End: ultimo,
    };
    if (e.key === "Escape") {
      elegir(null);
      return;
    }
    if (!(e.key in a)) return;
    e.preventDefault();
    elegir(Math.max(0, Math.min(ultimo, a[e.key])));
  };

  const leido = punto ?? g.puntos[ultimo];
  const cuando = punto ? fechaCorta(punto.date) : "Hoy";

  return (
    <div className={className}>
      <SelectorSegmentado
        opciones={RANGOS}
        valor={rango}
        onCambio={(id) => {
          setElegido(null);
          setRango(id);
        }}
        etiqueta="Periodo de la forma"
        idPanel={idPanel}
        className={s.rango}
      />
      <CambioDeContenido clave={rango} nombre={`${idPanel}-vista`}>
        <div id={`${idPanel}-${rango}`} role="tabpanel" aria-labelledby={`${idPanel}-tab-${rango}`}>
          <TarjetaDeForma
            key={rango}
            serie={serie}
            grafica={g}
            className={claseDeTarjeta}
            subtitulo={`${cuando}, ${orientativa && !punto ? "aún orientativa" : comoVaLaFrescura(leido.tsb)}`}
            lectura={punto}
            pie={punto ? fechaCorta(punto.date) : "hoy"}
            lienzo={{
              className: s.lienzo,
              role: "slider",
              tabIndex: 0,
              "aria-label": "Día de la gráfica de forma",
              "aria-orientation": "horizontal",
              "aria-valuemin": 0,
              "aria-valuemax": ultimo,
              "aria-valuenow": indice ?? ultimo,
              "aria-valuetext": `${cuando}: fondo ${leido.ctl}, fatiga ${leido.atl}, frescura ${conSigno(leido.tsb)}`,
              onPointerDown: (e) => {
                apretado.current = true;
                // Captura: el arrastre sigue aunque el dedo salga del lienzo.
                e.currentTarget.setPointerCapture?.(e.pointerId);
                desdeElDedo(e);
              },
              onPointerMove: (e) => {
                if (apretado.current || e.pointerType === "mouse") desdeElDedo(e);
              },
              onPointerUp: () => {
                apretado.current = false;
                elegir(null);
              },
              onPointerCancel: () => {
                apretado.current = false;
                elegir(null);
              },
              onPointerLeave: (e) => {
                if (e.pointerType === "mouse" && !apretado.current) elegir(null);
              },
              onKeyDown: alTeclear,
              onBlur: () => elegir(null),
            }}
            capa={
              <>
                {hueco > 0 ? (
                  <span className={s.vacio} style={{ "--hueco": `${hueco * 100}%` } as CSSProperties} aria-hidden>
                    {hueco > 0.4 ? <span>Aquí aún no hay datos</span> : null}
                  </span>
                ) : null}
                {punto ? (
                  <span className={s.cursor} style={{ "--x": `${(punto.x / g.ancho) * 100}%` } as CSSProperties} aria-hidden>
                    <i style={{ "--y": `${(punto.yAtl / g.alto) * 100}%`, "--c": "var(--forma-atl)" } as CSSProperties} />
                    <i style={{ "--y": `${(punto.yCtl / g.alto) * 100}%`, "--c": "var(--forma-ctl)" } as CSSProperties} />
                  </span>
                ) : null}
              </>
            }
            eje={
              <div className={s.eje} aria-hidden>
                {g.eje.map((e, i) => {
                  const fin = i === g.eje.length - 1;
                  // Un mes pegado a «Hoy» se pisaría con él: se calla.
                  if (!fin && rango !== "6s" && e.x / g.ancho > 0.86) return null;
                  return (
                    <span
                      key={`${e.texto}-${i}`}
                      data-fin={fin || undefined}
                      data-centro={(rango === "6s" && i > 0 && !fin) || undefined}
                      style={{ "--x": `${(e.x / g.ancho) * 100}%` } as CSSProperties}
                    >
                      {e.texto}
                    </span>
                  );
                })}
              </div>
            }
            nota={
              orientativa ? (
                <p className={s.nota}>
                  La forma necesita unas 6 semanas de entrenos para ser fiable. Lo que ves es el arranque.
                </p>
              ) : undefined
            }
          />
        </div>
      </CambioDeContenido>
    </div>
  );
}
