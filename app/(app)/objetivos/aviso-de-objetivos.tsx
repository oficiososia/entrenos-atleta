"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { piezasDeFormulario as f } from "@/components/cuenta/lista-de-ajustes";

/**
 * Lo último que ha pasado en `/objetivos` («Objetivo guardado.», «Cambios
 * guardados.», «Carrera eliminada.»), dicho en una línea junto a los botones
 * de la pantalla. El alta y la edición van en una hoja que se cierra al
 * guardar, así que el «guardado» no cabe dentro de ella: lo dice la página.
 *
 * `<ConAvisoDeObjetivos>` envuelve la pantalla (`page.tsx`); las filas y el
 * alta avisan con `useAnunciar()`; `<AvisoDeObjetivos>` pinta la línea, que
 * reserva su alto (nada se mueve cuando aparece) y se borra sola.
 */

/** Lo que dura el aviso a la vista. */
const DURA_MS = 8000;

type Aviso = { texto: string; n: number };

const Contexto = createContext<{ aviso: Aviso | null; anunciar: (texto: string) => void }>({
  aviso: null,
  anunciar: () => {},
});

export function ConAvisoDeObjetivos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  // `n` distingue dos avisos seguidos con el mismo texto (dos ediciones): el
  // segundo vuelve a contar su tiempo.
  const anunciar = useCallback((texto: string) => setAviso((a) => ({ texto, n: (a?.n ?? 0) + 1 })), []);

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(null), DURA_MS);
    return () => window.clearTimeout(t);
  }, [aviso]);

  const valor = useMemo(() => ({ aviso, anunciar }), [aviso, anunciar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Avisa de lo que acaba de pasar (fuera de `<ConAvisoDeObjetivos>` no hace nada). */
export function useAnunciar(): (texto: string) => void {
  return useContext(Contexto).anunciar;
}

/** La línea de estado: siempre montada, para que el lector de pantalla la oiga cambiar. */
export function AvisoDeObjetivos() {
  const { aviso } = useContext(Contexto);
  return (
    <p className={f.estado} data-tono="hecho" role="status">
      {aviso?.texto}
    </p>
  );
}
