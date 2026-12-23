"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * LOS ESTADOS DE LAS CURVAS DE PICOS que no son las curvas (23-dic-2026): hasta
 * hoy, si el cálculo no llegaba, la tarjeta se quedaba en el esqueleto para
 * siempre. Ahora la petición nunca calcula (`lib/actividades/picos-persistidos.ts`)
 * y la pantalla dice lo que pasa:
 *
 *   · `calculando`: la primera vez, sin nada guardado. Pregunta cada pocos
 *     segundos a `/api/picos/estado` (una fila pequeña, sin streams) y, cuando
 *     está, refresca el árbol de servidor (`router.refresh()`) UNA vez.
 *   · `al-dia`: se pintan las de la última vez (con su fecha, en la página) y,
 *     callada, la misma pregunta: cuando se han puesto al día, se refresca.
 *   · `error`: el aviso con «Reintentar».
 *
 * Preguntar al endpoint y no refrescar la página en cada vuelta: un refresco
 * vuelve a leer TODAS las tarjetas de Analítica (carga, totales, zonas).
 */
const CADA_MS = 4_000;
/** ~1 min: si no llega, se dice y se ofrece reintentar. */
const INTENTOS = 15;

const enlace =
  "inline-flex min-h-11 items-center text-[color:var(--color-fg)] underline underline-offset-4 disabled:opacity-60";

/** Pregunta hasta que esté; `true` = ya está y se ha pedido el refresco. */
function useEsperarPicos(activo: boolean, alRendirse: () => void) {
  const router = useRouter();
  const rendirse = useRef(alRendirse);
  // La última `alRendirse`, fuera del render (el reloj la lee segundos después).
  useEffect(() => {
    rendirse.current = alRendirse;
  }, [alRendirse]);

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    let vueltas = 0;
    let reloj: ReturnType<typeof setTimeout>;
    const preguntar = async () => {
      vueltas++;
      try {
        const r = await fetch("/api/picos/estado", { cache: "no-store" });
        const { estado } = (await r.json()) as { estado?: string };
        if (!vivo) return;
        if (estado === "listo") {
          router.refresh();
          return;
        }
        if (estado === "error") {
          rendirse.current();
          return;
        }
      } catch {
        // Sin red un momento: se sigue preguntando hasta el tope.
      }
      if (!vivo) return;
      if (vueltas >= INTENTOS) rendirse.current();
      else reloj = setTimeout(preguntar, CADA_MS);
    };
    reloj = setTimeout(preguntar, CADA_MS);
    return () => {
      vivo = false;
      clearTimeout(reloj);
    };
  }, [activo, router]);
}

function Reintentar({ etiqueta = "Reintentar" }: { etiqueta?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className={enlace} onClick={() => start(() => router.refresh())} disabled={pending}>
      {pending ? "Reintentando…" : etiqueta}
    </button>
  );
}

export function EstadoDePicos({ modo, className = "" }: { modo: "calculando" | "al-dia" | "error"; className?: string }) {
  const [rendido, setRendido] = useState(false);
  useEsperarPicos(modo !== "error" && !rendido, () => setRendido(true));

  if (modo === "al-dia") return null;

  if (modo === "error") {
    return (
      <p role="alert" className={`${className} text-sm text-[color:var(--color-danger-text)]`}>
        No se pudieron leer tus curvas. <Reintentar />
      </p>
    );
  }

  return (
    <p role="status" aria-live="polite" className={`${className} text-sm text-[color:var(--color-fg-muted)]`}>
      {rendido ? (
        <>
          Tus curvas están tardando más de lo normal. <Reintentar />
        </>
      ) : (
        "Calculando tus curvas… tarda un momento la primera vez."
      )}
    </p>
  );
}
