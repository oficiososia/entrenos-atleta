"use client";

import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import type { FilaFeed } from "@/lib/grupo-social/contrato";
import type { ProximaInsignia } from "@/lib/grupo-social/vitrina";

import { HojaDeComentarios } from "./comentarios";
import { HojaDeInsignia, type InsigniaElegida } from "./hoja-de-insignia";
import { HojaDeProximas } from "./hoja-de-proximas";

/**
 * LAS HOJAS de `/grupo` (comentarios de un ítem del feed, detalle de una
 * insignia y la lista de todas las próximas), una de cada a la vez para toda la pantalla: el feed y la vitrina
 * las abren con `useHojasDelGrupo`. (Que no queden encerradas dentro del cielo
 * ya no depende de dónde se monten: `<Sheet>` se pinta siempre en el shell.)
 */

type AlContar = (clave: string, n: number) => void;

const Contexto = createContext<{
  comentarios: (item: FilaFeed, alContar: AlContar) => void;
  insignia: (e: InsigniaElegida) => void;
  proximas: (lista: readonly ProximaInsignia[]) => void;
} | null>(null);

export function useHojasDelGrupo() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useHojasDelGrupo fuera de <HojasDelGrupo>");
  return c;
}

export function HojasDelGrupo({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<FilaFeed | null>(null);
  const [insignia, setInsignia] = useState<InsigniaElegida | null>(null);
  const [proximas, setProximas] = useState<readonly ProximaInsignia[] | null>(null);
  // Quién lleva la cuenta de comentarios del ítem abierto (el feed).
  const alContar = useRef<AlContar | null>(null);

  const valor = useMemo(
    () => ({
      comentarios: (i: FilaFeed, contar: AlContar) => {
        alContar.current = contar;
        setItem(i);
      },
      insignia: setInsignia,
      proximas: setProximas,
    }),
    [],
  );

  return (
    <Contexto.Provider value={valor}>
      {children}
      <HojaDeComentarios item={item} onClose={() => setItem(null)} onCuenta={(k, n) => alContar.current?.(k, n)} />
      <HojaDeInsignia elegida={insignia} onClose={() => setInsignia(null)} />
      <HojaDeProximas
        proximas={proximas}
        onClose={() => setProximas(null)}
        onAbrir={(p) => {
          // Una hoja a la vez: la lista se cierra y se abre la de la insignia.
          setProximas(null);
          setInsignia({ tipo: "proxima", p });
        }}
      />
    </Contexto.Provider>
  );
}
