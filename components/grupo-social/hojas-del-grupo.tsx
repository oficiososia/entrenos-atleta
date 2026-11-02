"use client";

import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import type { FilaFeed } from "@/lib/grupo-social/contrato";

import { HojaDeComentarios } from "./comentarios";
import { HojaDeInsignia, type InsigniaElegida } from "./hoja-de-insignia";

/**
 * LAS HOJAS de `/grupo` (comentarios de un ítem del feed y detalle de una
 * insignia), montadas FUERA del cielo. `<Sheet>` se coloca con
 * `position: absolute; inset: 0` sobre el shell: dentro del lienzo de
 * `<Cielo>` (que tiene `position`) o de una tarjeta de vidrio (cuyo
 * `backdrop-filter` también hace de contenedor) quedaría encerrada en esa caja.
 * El feed y la vitrina las abren con `useHojasDelGrupo`.
 */

type AlContar = (clave: string, n: number) => void;

const Contexto = createContext<{
  comentarios: (item: FilaFeed, alContar: AlContar) => void;
  insignia: (e: InsigniaElegida) => void;
} | null>(null);

export function useHojasDelGrupo() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useHojasDelGrupo fuera de <HojasDelGrupo>");
  return c;
}

export function HojasDelGrupo({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<FilaFeed | null>(null);
  const [insignia, setInsignia] = useState<InsigniaElegida | null>(null);
  // Quién lleva la cuenta de comentarios del ítem abierto (el feed).
  const alContar = useRef<AlContar | null>(null);

  const valor = useMemo(
    () => ({
      comentarios: (i: FilaFeed, contar: AlContar) => {
        alContar.current = contar;
        setItem(i);
      },
      insignia: setInsignia,
    }),
    [],
  );

  return (
    <Contexto.Provider value={valor}>
      {children}
      <HojaDeComentarios item={item} onClose={() => setItem(null)} onCuenta={(k, n) => alContar.current?.(k, n)} />
      <HojaDeInsignia elegida={insignia} onClose={() => setInsignia(null)} />
    </Contexto.Provider>
  );
}
