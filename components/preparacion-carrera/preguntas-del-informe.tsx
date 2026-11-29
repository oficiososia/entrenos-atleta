"use client";

import { useState } from "react";

import { casillaClassName } from "@/components/ui/casilla";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { ETIQUETAS } from "@/lib/preparacion-carrera/formulario";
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
 */

function Chips<K extends keyof typeof ETIQUETAS>({ nombre, titulo, ayuda }: { nombre: K; titulo: string; ayuda?: string }) {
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
            {etiqueta}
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
        <p id={`${id}-error`} className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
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
}: {
  errores?: { tiempo_objetivo?: string; marca?: string; productos?: string };
  triatlon?: boolean;
  /** El catálogo de productos (activos). `undefined`: sin selector; `null`: no se pudo leer (solo la entrada libre). */
  productos?: readonly ProductoDeNutricion[] | null;
}) {
  return (
    <div className="grid gap-5">
      <Chips nombre="objetivo" titulo="Tu objetivo" />
      <Chips nombre="experiencia" titulo="¿Has hecho ya esta distancia?" />
      <Chips nombre="hidratos_entreno_g_h" titulo="Hidratos que ya tomas en tus entrenos largos" ayuda="Geles, barritas o bebida con hidratos, por hora. Decide cuánto puedes tomar en carrera." />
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
          <Tiempo
            titulo="Tiempo de esa marca"
            campos={[
              { nombre: "marca_h", unidad: "h", max: 10 },
              { nombre: "marca_min", unidad: "min", max: 59 },
              { nombre: "marca_seg", unidad: "s", max: 59 },
            ]}
            error={errores.marca}
          />
        </div>
      ) : null}
      {productos !== undefined ? <ElegirProductos catalogo={productos} error={errores.productos} /> : null}
    </div>
  );
}
