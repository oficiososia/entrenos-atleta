"use client";

import { useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { CambioDeContenido } from "@/components/layout/transiciones";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { useLupa } from "@/components/ui/usar-lupa";
import { PUNTO_CON_LUPA, ValorBajoElDedo } from "@/components/ui/valor-bajo-el-dedo";

import {
  comoVaLaFrescura,
  conSigno,
  diasConForma,
  esFormaOrientativa,
  fechaCorta,
  graficaDeForma,
  OPCIONES_DE_RANGO,
  puntoMasCercano,
  type PuntoDeLaPmc,
  type RangoDeForma,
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
 *    Bajo el dedo, los dos puntos crecen y su valor se lee al lado
 *    (`components/ui/usar-lupa.ts`); al soltar se van fundiéndose.
 *    Con teclado: flechas (un día), Re Pág / Av Pág (una semana), Inicio y
 *    Fin; Escape o salir del foco vuelve a hoy. El arrastre vertical sigue
 *    siendo de la página (`touch-action: pan-y`).
 *
 * Quien acaba de empezar ve la línea solo en sus días, a la derecha, y el
 * subtítulo «aún orientativa» (`esFormaOrientativa`; el porqué lo explica la
 * pantalla, al final, para no mover nada al llegar).
 *
 * Sin dos días de datos no pinta nada (`null`): la pantalla decide qué decir.
 */

export type { RangoDeForma };

export const RANGOS: readonly { id: RangoDeForma; etiqueta: string }[] = [
  { id: "6s", etiqueta: "6 semanas" },
  { id: "3m", etiqueta: "3 meses" },
  { id: "ano", etiqueta: "Año" },
];

export function FormaInteractiva({
  serie,
  sinDatosDesde,
  className,
}: {
  /** La PMC diaria, en orden y hasta hoy (o hasta `sinDatosDesde`); el año entero si se quiere el rango «Año». */
  serie: readonly PuntoDeLaPmc[];
  /** El último día con datos, si después puede faltar algo: la serie acaba en él y nada se llama «hoy». */
  sinDatosDesde?: string;
  className?: string;
}) {
  const idPanel = `forma${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [rango, setRango] = useState<RangoDeForma>("6s");
  const [elegido, setElegido] = useState<number | null>(null);
  // El último día leído: el cursor se funde donde estaba al soltar, no desaparece de golpe.
  const [visto, setVisto] = useState<number | null>(null);
  const apretado = useRef(false);
  const lienzo = useLupa();

  const g = useMemo(() => graficaDeForma(serie, { ...OPCIONES_DE_RANGO[rango], hasta: sinDatosDesde }), [serie, rango, sinDatosDesde]);
  const orientativa = useMemo(() => esFormaOrientativa(diasConForma(serie)), [serie]);

  if (!g) return null;

  const ultimo = g.puntos.length - 1;
  const indice = elegido == null ? null : Math.min(elegido, ultimo);
  const punto = indice == null ? null : g.puntos[indice];
  const hueco = g.inicio / g.ancho;

  const elegir = (i: number | null) => {
    setElegido(i);
    if (i != null) setVisto(i);
  };
  const conCursor = visto == null ? null : g.puntos[Math.min(visto, ultimo)];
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
  // El último día de la serie es hoy: se llama igual lo elija el dedo o nadie.
  // Si puede faltar algo, el último es el último con datos, y se llama por su fecha.
  const fin = sinDatosDesde ? fechaCorta(sinDatosDesde) : "Hoy";
  const enOtroDia = punto != null && indice !== ultimo;
  const cuando = enOtroDia ? fechaCorta(punto.date) : fin;

  return (
    <div className={className}>
      <SelectorSegmentado
        opciones={RANGOS}
        valor={rango}
        onCambio={(id) => {
          setElegido(null);
          setVisto(null);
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
            subtitulo={
              sinDatosDesde && !enOtroDia
                ? `Datos hasta el ${fin}`
                : `${cuando}, ${orientativa && !punto ? "aún orientativa" : comoVaLaFrescura(leido.tsb)}`
            }
            sinDatosDesde={sinDatosDesde}
            lectura={sinDatosDesde && !enOtroDia ? null : punto}
            pie={punto ? fechaCorta(punto.date) : sinDatosDesde ? fin : "hoy"}
            lienzo={{
              ref: lienzo,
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
                {conCursor ? (
                  <>
                    <span
                      className={s.cursor}
                      data-suelto={!punto || undefined}
                      style={{ "--x": `${(conCursor.x / g.ancho) * 100}%` } as CSSProperties}
                      aria-hidden
                    >
                      <i className={PUNTO_CON_LUPA} style={{ "--y": `${(conCursor.yAtl / g.alto) * 100}%`, "--c": "var(--forma-atl)" } as CSSProperties} />
                      <i className={PUNTO_CON_LUPA} style={{ "--y": `${(conCursor.yCtl / g.alto) * 100}%`, "--c": "var(--forma-ctl)" } as CSSProperties} />
                    </span>
                    <ValorBajoElDedo
                      x={conCursor.x / g.ancho}
                      y={(conCursor.yAtl + conCursor.yCtl) / 2 / g.alto}
                      filas={[
                        { texto: `Fondo ${conCursor.ctl}`, color: "var(--forma-ctl)" },
                        { texto: `Fatiga ${conCursor.atl}`, color: "var(--forma-atl)" },
                      ]}
                    />
                  </>
                ) : null}
              </>
            }
            eje={
              <div className={s.eje} aria-hidden>
                {g.eje.map((e, i) => {
                  const esElFin = i === g.eje.length - 1;
                  // Un mes pegado al último rótulo se pisaría con él: se calla.
                  if (!esElFin && rango !== "6s" && e.x / g.ancho > (sinDatosDesde ? 0.8 : 0.86)) return null;
                  return (
                    <span
                      key={`${e.texto}-${i}`}
                      data-fin={esElFin || undefined}
                      data-centro={(rango === "6s" && i > 0 && !esElFin) || undefined}
                      style={{ "--x": `${(e.x / g.ancho) * 100}%` } as CSSProperties}
                    >
                      {e.texto}
                    </span>
                  );
                })}
              </div>
            }
          />
        </div>
      </CambioDeContenido>
    </div>
  );
}
