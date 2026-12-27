"use client";

import { useRef, type RefCallback } from "react";

import { useLupa } from "@/components/ui/usar-lupa";
import { aumento, masCercano } from "@/lib/ui/lupa";

/** Con el dedo tan por encima de la barra (px), soltar no abre nada: es la forma de arrepentirse. */
const FUERA_DE_LA_BARRA = 64;

/**
 * LA BARRA DE PESTAÑAS CON EL DEDO (27-dic-2026): al deslizarlo por ella crece
 * el icono de debajo, como en el Dock, y al soltar se abre esa pestaña. Un
 * toque normal no pasa por aquí: lo sigue atendiendo el enlace, igual de
 * rápido. No hay toque háptico al pasar de una a otra ni al soltar.
 *
 * `alElegir` recibe el `href` de la pestaña. El teclado y el lector de pantalla
 * usan los enlaces.
 */
export function useLupaDePestanas(alElegir: (href: string) => void): RefCallback<HTMLElement> {
  const medidas = useRef<{ enlaces: HTMLAnchorElement[]; centros: number[]; arriba: number } | null>(null);
  const bajo = useRef<HTMLAnchorElement | null>(null);

  const marcar = (enlace: HTMLAnchorElement | null) => {
    if (bajo.current === enlace) return;
    bajo.current?.removeAttribute("data-bajo-el-dedo");
    enlace?.setAttribute("data-bajo-el-dedo", "");
    bajo.current = enlace;
  };

  return useLupa({
    umbral: 10,
    espera: null,
    soloTactil: true,
    alSacar: (barra) => {
      const enlaces = Array.from(barra.querySelectorAll("a"));
      medidas.current = {
        enlaces,
        centros: enlaces.map((a) => {
          const r = a.getBoundingClientRect();
          return r.left + r.width / 2;
        }),
        arriba: barra.getBoundingClientRect().top,
      };
    },
    alMover: (x, y) => {
      const m = medidas.current;
      if (!m) return;
      const dentro = y > m.arriba - FUERA_DE_LA_BARRA;
      marcar(dentro ? (m.enlaces[masCercano(m.centros, x)] ?? null) : null);
      m.enlaces.forEach((a, i) => {
        a.style.setProperty("--z", dentro ? aumento(x - m.centros[i]!, { radio: 110, maximo: 0.4 }).toFixed(3) : "1");
      });
    },
    alSoltar: (_x, _y, cancelado) => {
      const elegido = bajo.current;
      marcar(null);
      for (const a of medidas.current?.enlaces ?? []) a.style.removeProperty("--z");
      medidas.current = null;
      const href = elegido?.getAttribute("href");
      if (href && !cancelado) alElegir(href);
    },
  });
}
