"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

import { FeedbackSheet, type FeedbackTarget } from "@/components/hoy/feedback-sheet";
import { Sheet } from "@/components/ui/sheet";

/**
 * LA HOJA «CÓMO FUE EL ENTRENO» en la ficha: la misma de Hoy
 * (`FeedbackSheet`, que guarda en la sesión del plan con la que casó la
 * actividad). Aquí solo se abre desde dos sitios, el botón de la sección y el
 * de la barra de acción, así que vive en un proveedor. Al guardar, la ficha
 * se vuelve a leer.
 */
const Contexto = createContext<(() => void) | null>(null);

export function HojaDeSensaciones({ sesion, children }: { sesion: FeedbackTarget | null; children: ReactNode }) {
  const [abierta, setAbierta] = useState(false);
  const router = useRouter();
  const abrir = useCallback(() => setAbierta(true), []);
  const cerrar = useCallback(() => setAbierta(false), []);
  const guardado = useCallback(() => {
    setAbierta(false);
    router.refresh();
  }, [router]);
  if (!sesion) return <>{children}</>;
  return (
    <Contexto.Provider value={abrir}>
      {children}
      <Sheet open={abierta} onClose={cerrar} label="Cómo fue el entreno">
        {abierta ? <FeedbackSheet key={sesion.id} target={sesion} onCancel={cerrar} onSaved={guardado} /> : null}
      </Sheet>
    </Contexto.Provider>
  );
}

/** Un botón que abre la hoja. Fuera del proveedor (sin sesión del plan) no pinta nada. */
export function BotonDeSensaciones({ className, children }: { className?: string; children: ReactNode }) {
  const abrir = useContext(Contexto);
  if (!abrir) return null;
  return (
    <button type="button" className={className} onClick={abrir}>
      {children}
    </button>
  );
}
