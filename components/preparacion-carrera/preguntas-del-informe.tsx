"use client";

import { useState, type ReactNode } from "react";

import { casillaClassName } from "@/components/ui/casilla";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { CIFRA_DE_HIDRATOS_ENTRENO, ETIQUETAS } from "@/lib/preparacion-carrera/formulario";
import type { ProductoDeNutricion } from "@/lib/preparacion-carrera/productos";
import { cn } from "@/lib/utils";

import { ElegirProductos } from "./elegir-productos";

/**
 * LAS PREGUNTAS DEL INFORME (las mismas en Nexo y en la página pública):
 * objetivo, experiencia, hidratos que ya tomas en entrenos, tiempo objetivo y
 * una marca reciente. Chips de una sola elección (radios con la forma de
 * `<Casilla>`, como la prioridad de /objetivos) y tiempos en h · min · s.
 * Sin peso ni salud: no hay campo para ello. Va dentro del `<form>` de quien
 * la usa; los nombres de los campos los lee `lib/preparacion-carrera/formulario.ts`.
 * Con `productos` (el catálogo leído; `null` si no se pudo leer), además, lo
 * que va a tomar en carrera y la cafeína (`elegir-productos.tsx`, NUTRICION-TOMAS §4).
 *
 * `ligero` (el formulario público, 1-dic-2026; PROPUESTA-MEJORAS F2/F3): a la
 * vista, solo las tres preguntas de un toque y el tiempo objetivo; la marca y
 * lo que va a tomar, PLEGADOS (`<Plegable>`), con «opcional» en su título. Lo
 * plegado sigue dentro del `<form>`: se envía igual y, con un error dentro, se
 * abre solo. Las preguntas y sus nombres son los mismos.
 */

/**
 * Una parte OPCIONAL plegada (`<details>`): el título dice qué es y que es
 * opcional; `resumen`, en una línea, para qué sirve. Se abre sola si hay un
 * error dentro (`abrir`). Lo plegado no se borra: va en el envío.
 */
export function Plegable({ titulo, resumen, abrir = false, children }: { titulo: string; resumen?: string; abrir?: boolean; children: ReactNode }) {
  const [abierto, setAbierto] = useState(abrir);
  const visto = abierto || abrir;
  return (
    <details
      open={visto}
      onToggle={(e) => setAbierto(e.currentTarget.open)}
      className="group rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:color-mix(in_srgb,var(--color-surface)_70%,transparent)]"
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-[length:var(--fs-4-5)] font-bold leading-snug text-[color:var(--color-fg)]">
            {titulo} <span className="font-semibold text-[color:var(--color-fg-muted)]">(opcional)</span>
          </span>
          {resumen ? <span className="text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg-muted)]">{resumen}</span> : null}
        </span>
        <span aria-hidden="true" className="grid size-8 flex-none place-items-center rounded-full border border-[color:var(--color-border)] text-[length:var(--fs-5)] font-bold text-[color:var(--color-fg-muted)] transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="grid gap-4 border-t border-[color:var(--color-border-subtle)] px-3.5 pt-3 pb-4">{children}</div>
    </details>
  );
}

function Chips<K extends keyof typeof ETIQUETAS>({ nombre, titulo, ayuda, detalle }: { nombre: K; titulo: string; ayuda?: string; detalle?: Partial<Record<string, string>> }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const opciones = Object.entries(ETIQUETAS[nombre]) as Array<[string, string]>;
  return (
    <fieldset className="grid gap-2">
      <legend className={cn(etiquetaClassName, "mb-1")}>{titulo}</legend>
      {ayuda ? <p className="-mt-1 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">{ayuda}</p> : null}
      <div className="flex flex-wrap gap-2">
        {opciones.map(([valor, etiqueta]) => (
          <label key={valor} className={casillaClassName(elegido === valor)}>
            <input
              type="radio"
              name={nombre}
              value={valor}
              className="sr-only"
              checked={elegido === valor}
              onChange={() => setElegido(valor)}
              onClick={() => elegido === valor && setElegido(null)}
            />
            {detalle?.[valor] ? (
              <span className="grid text-left leading-tight">
                <span>{etiqueta}</span>
                <span className="text-[length:var(--fs-3)] font-normal text-[color:var(--color-fg-muted)]">{detalle[valor]}</span>
              </span>
            ) : (
              etiqueta
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Tiempo({ titulo, campos, error, ayuda }: { titulo: string; campos: Array<{ nombre: string; unidad: string; max: number }>; error?: string; ayuda?: string }) {
  const id = campos[0]!.nombre;
  return (
    <fieldset className="grid gap-2" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className={cn(etiquetaClassName, "mb-1")}>{titulo}</legend>
      {ayuda ? <p className="-mt-1 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">{ayuda}</p> : null}
      <div className="flex items-center gap-2">
        {campos.map((c) => (
          <label key={c.nombre} className="flex items-center gap-1.5">
            <input
              name={c.nombre}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={c.max > 99 ? 3 : 2}
              aria-label={`${titulo}: ${c.unidad}`}
              aria-invalid={error ? true : undefined}
              className={cn(inputClassName, "w-[4.25rem] text-center tabular-nums")}
            />
            <span className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">{c.unidad}</span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${id}-error`} data-error className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function PreguntasDelInforme({
  errores = {},
  triatlon = false,
  productos,
  ligero = false,
  despues,
}: {
  errores?: { tiempo_objetivo?: string; marca?: string; productos?: string };
  triatlon?: boolean;
  /** El catálogo de productos (activos). `undefined`: sin selector; `null`: no se pudo leer (solo la entrada libre). */
  productos?: readonly ProductoDeNutricion[] | null;
  /** El formulario público: la marca y los productos, plegados y opcionales. */
  ligero?: boolean;
  /** Más plegables opcionales del que la usa, debajo de los suyos (el público: «mi hotel»). */
  despues?: ReactNode;
}) {
  if (ligero) {
    return (
      <div className="grid gap-5">
        <Chips nombre="objetivo" titulo="¿Qué buscas?" />
        <Chips nombre="experiencia" titulo="¿Has hecho ya esta distancia?" />
        <Chips
          nombre="hidratos_entreno_g_h"
          detalle={CIFRA_DE_HIDRATOS_ENTRENO}
          titulo="¿Cuántos hidratos tomas en tus entrenos largos?"
          ayuda="Geles, barritas o bebida con hidratos, por hora. Con esto decido cuánto puedes tomar en carrera. Si no lo sabes, déjalo."
        />
        <Tiempo
          titulo="Tiempo objetivo (opcional)"
          ayuda={triatlon ? undefined : "Con él, o con una marca reciente, te doy el ritmo."}
          campos={[
            { nombre: "objetivo_h", unidad: "h", max: 50 },
            { nombre: "objetivo_min", unidad: "min", max: 59 },
          ]}
          error={errores.tiempo_objetivo}
        />
        <div className="grid gap-2.5">
          {!triatlon ? (
            <Plegable titulo="Una marca reciente" resumen="De los últimos dos meses: con ella te doy un rango de ritmo." abrir={!!errores.marca}>
              <CamposDeLaMarca error={errores.marca} />
            </Plegable>
          ) : null}
          {productos !== undefined ? (
            <Plegable titulo="Lo que vas a tomar en carrera" resumen="Tus geles, bebida o barritas y la cafeína: el plan de tomas sale con ellos." abrir={!!errores.productos}>
              <ElegirProductos catalogo={productos} error={errores.productos} conTitulo={false} />
            </Plegable>
          ) : null}
          {despues}
        </div>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <Chips nombre="objetivo" titulo="Tu objetivo" />
      <Chips nombre="experiencia" titulo="¿Has hecho ya esta distancia?" />
      <Chips nombre="hidratos_entreno_g_h" detalle={CIFRA_DE_HIDRATOS_ENTRENO} titulo="Hidratos que ya tomas en tus entrenos largos" ayuda="Geles, barritas o bebida con hidratos, por hora. Decide cuánto puedes tomar en carrera." />
      <Tiempo
        titulo="Tiempo objetivo (opcional)"
        campos={[
          { nombre: "objetivo_h", unidad: "h", max: 50 },
          { nombre: "objetivo_min", unidad: "min", max: 59 },
        ]}
        error={errores.tiempo_objetivo}
      />
      {!triatlon ? (
        <div className="grid gap-3">
          <Chips nombre="marca_distancia" titulo="Una marca de los últimos dos meses (opcional)" ayuda="Con ella te damos un rango de ritmo. Sin marca ni objetivo, no hay ritmo." />
          <TiempoDeLaMarca error={errores.marca} />
        </div>
      ) : null}
      {productos !== undefined ? <ElegirProductos catalogo={productos} error={errores.productos} /> : null}
    </div>
  );
}

function TiempoDeLaMarca({ error }: { error?: string }) {
  return (
    <Tiempo
      titulo="Tiempo de esa marca"
      campos={[
        { nombre: "marca_h", unidad: "h", max: 10 },
        { nombre: "marca_min", unidad: "min", max: 59 },
        { nombre: "marca_seg", unidad: "s", max: 59 },
      ]}
      error={error}
    />
  );
}

/** La marca dentro de su plegable (el título ya dice «de los últimos dos meses» y «opcional»). */
function CamposDeLaMarca({ error }: { error?: string }) {
  return (
    <>
      <Chips nombre="marca_distancia" titulo="Distancia" />
      <TiempoDeLaMarca error={error} />
    </>
  );
}
