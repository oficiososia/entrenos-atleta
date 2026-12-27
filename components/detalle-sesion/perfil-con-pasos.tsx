"use client";

import { useId, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Repeat } from "lucide-react";

import { useBarrasConLupa } from "@/components/ui/usar-lupa";
import { zoneColor, zoneTextColor } from "@/lib/design/tokens";
import { pasoPorClave, type FilaDePasos, type PasoDeLaFicha, type PasosDeLaFicha } from "@/lib/detalle-sesion/pasos";

import s from "./ficha.module.css";

/**
 * «PASO A PASO»: el perfil por zonas y, debajo, la lista de pasos (23-dic-2026,
 * dirección A · Ficha).
 *
 *  · El perfil es UN control (un `slider`): se toca o se arrastra el dedo por
 *    él y arriba se lee el bloque de debajo; con el teclado, las flechas. Así
 *    hay una sola diana, ancha y de la altura de la gráfica, aunque la sesión
 *    tenga treinta bloques de ocho píxeles.
 *  · Bajo el dedo, el bloque se ensancha y sus vecinos algo menos, como el
 *    Dock (`components/ui/usar-lupa.ts`): en treinta bloques de ocho píxeles se
 *    ve cuál se toca.
 *  · El color de zona nunca va solo: cada bloque con sitio lleva su «Z4»
 *    escrito dentro, la lectura lo dice con letras y cada fila de la lista
 *    empieza por la zona en texto.
 *  · La lista es la tabla de la gráfica: lo mismo, legible sin verla.
 */
export function PerfilConPasos({
  pasos,
  conPerfil = true,
  etiqueta = "Perfil de la sesión",
}: {
  pasos: PasosDeLaFicha;
  /** Sin la gráfica (un tramo corto del encadenado): solo la lista. */
  conPerfil?: boolean;
  etiqueta?: string;
}) {
  const [elegido, setElegido] = useState<number | null>(null);
  const idLectura = useId();
  const barras = useBarrasConLupa();
  const { bloques, eje } = pasos.perfil;
  const bloque = elegido != null ? (bloques[elegido] ?? null) : null;
  const paso = bloque ? pasoPorClave(pasos.filas, bloque.paso) : null;
  const total = bloques.reduce((n, b) => n + b.peso, 0) || 1;

  /** El bloque que hay bajo una x del perfil. */
  function bajoElDedo(e: PointerEvent<HTMLDivElement>): number {
    const caja = e.currentTarget.getBoundingClientRect();
    const x = Math.min(Math.max(e.clientX - caja.left, 0), caja.width - 1) / caja.width;
    let acumulado = 0;
    for (let i = 0; i < bloques.length; i++) {
      acumulado += bloques[i]!.peso / total;
      if (x < acumulado) return i;
    }
    return bloques.length - 1;
  }

  function conTeclado(e: KeyboardEvent<HTMLDivElement>) {
    const ultimo = bloques.length - 1;
    const actual = elegido ?? -1;
    let siguiente: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") siguiente = Math.min(actual + 1, ultimo);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") siguiente = Math.max(actual - 1, 0);
    else if (e.key === "Home") siguiente = 0;
    else if (e.key === "End") siguiente = ultimo;
    else if (e.key === "Escape") {
      setElegido(null);
      return;
    }
    if (siguiente == null) return;
    e.preventDefault();
    setElegido(siguiente);
  }

  return (
    <div className={s.pasoAPaso}>
      {conPerfil && bloques.length > 1 ? (
        <div className={s.perfil}>
          <p id={idLectura} className={s.lectura} aria-live="polite">
            {bloque && paso ? (
              <>
                <b>
                  {paso.nombre}
                  {bloque.vuelta ? <span>, {bloque.vuelta}</span> : null}
                </b>
                <span>
                  {paso.cantidad}
                  {paso.zona ? (
                    <>
                      {" · "}
                      <ZonaEscrita paso={paso} />
                    </>
                  ) : null}
                </span>
              </>
            ) : (
              <span>Toca un bloque para ver su paso</span>
            )}
          </p>
          <div
            ref={barras}
            className={s.barras}
            role="slider"
            tabIndex={0}
            aria-label={etiqueta}
            aria-orientation="horizontal"
            aria-valuemin={1}
            aria-valuemax={bloques.length}
            aria-valuenow={(elegido ?? 0) + 1}
            aria-valuetext={bloque ? bloque.etiqueta : "Ningún bloque elegido"}
            aria-describedby={idLectura}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              setElegido(bajoElDedo(e));
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === "touch") setElegido(bajoElDedo(e));
            }}
            onKeyDown={conTeclado}
          >
            {bloques.map((b, i) => (
              <span
                key={b.clave}
                className={s.barra}
                data-barra
                data-activo={i === elegido || undefined}
                data-apagado={(elegido != null && i !== elegido) || undefined}
                data-descanso={b.descanso || undefined}
                style={
                  {
                    flexGrow: b.peso,
                    "--alto": `${Math.round(b.alto * 100)}%`,
                    "--z": b.zona ? zoneColor(b.zona) : "var(--color-fg-subtle)",
                  } as CSSProperties
                }
              >
                <i />
                {b.zona && !b.descanso ? <em>{b.zona}</em> : null}
              </span>
            ))}
          </div>
          {eje ? (
            <div className={s.eje} aria-hidden>
              {eje.map((t, i) => (
                <span key={i}>{t}</span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      <ol className={s.pasos}>
        {pasos.filas.map((f) => (
          <Fila key={f.tipo === "paso" ? f.paso.clave : f.clave} fila={f} activo={bloque?.paso ?? null} />
        ))}
      </ol>
    </div>
  );
}

function ZonaEscrita({ paso }: { paso: PasoDeLaFicha }) {
  if (!paso.zona) return paso.rango ? <>{paso.rango}</> : null;
  return (
    <>
      <strong style={{ color: zoneTextColor(paso.zona) }}>
        {paso.zona}
        {paso.zonaHasta ? ` a ${paso.zonaHasta}` : ""}
      </strong>
      {paso.rango ? ` ${paso.rango}` : ""}
    </>
  );
}

function Fila({ fila, activo }: { fila: FilaDePasos; activo: string | null }) {
  if (fila.tipo === "repeticion") {
    return (
      <li className={s.repeticion}>
        <p className={s.veces}>
          <Repeat aria-hidden />
          {fila.veces} veces
        </p>
        <ol>
          {fila.filas.map((f) => (
            <Fila key={f.tipo === "paso" ? f.paso.clave : f.clave} fila={f} activo={activo} />
          ))}
        </ol>
      </li>
    );
  }
  const p = fila.paso;
  return (
    <li
      className={s.paso}
      data-activo={p.clave === activo || undefined}
      data-descanso={p.tipo === "descanso" || undefined}
      style={{ "--z": p.zona ? zoneColor(p.zona) : "var(--color-fg-subtle)" } as CSSProperties}
    >
      <span className={s.pasoMarca} aria-hidden />
      <span className={s.pasoTexto}>
        <b>{p.nombre}</b>
        {p.zona || p.rango ? (
          <span>
            <ZonaEscrita paso={p} />
          </span>
        ) : null}
        {p.detalle ? <small>{p.detalle}</small> : null}
      </span>
      <span className={s.pasoCantidad}>{p.cantidad}</span>
    </li>
  );
}
