"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * EL ACORDEÓN DEL DÍA (QA 9-nov, X-09: con cuatro sesiones el día medía 7.565
 * px, cada una con su formulario entero). Con VARIAS sesiones, una sola va
 * desplegada a la vez: de las demás se ve el héroe (título, cifras, estado) y
 * un botón «Ver la sesión» que la abre y cierra la que estaba abierta. Con UNA,
 * no hay acordeón: todo a la vista, como siempre.
 *
 * Lo plegado se OCULTA, no se desmonta: lo que hubieras escrito en la nota o el
 * RPE elegido siguen ahí al volver, y nada de lo que hace la tarjeta se pierde.
 * Patrón de disclosure (WAI-ARIA): `aria-expanded` + `aria-controls`.
 *
 * Lo monta `app/(app)/calendario/dia/[date]/page.tsx` alrededor de las
 * sesiones; cada `components/assignment-card.tsx` pinta su `BotonDelAcordeon`
 * en el héroe y envuelve el resto en `CuerpoDelAcordeon`.
 */

interface Acordeon {
  abierta: string | null;
  alternar: (id: string) => void;
}

const Contexto = createContext<Acordeon | null>(null);

export function AcordeonDelDia({
  ids,
  inicial,
  children,
}: {
  /** Las sesiones del día, en orden. Con una sola no hay acordeón. */
  ids: readonly string[];
  /** La que sale abierta (la primera pendiente, si no la primera). */
  inicial: string | null;
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState<string | null>(inicial ?? ids[0] ?? null);
  if (ids.length < 2) return <>{children}</>;
  return (
    <Contexto.Provider value={{ abierta, alternar: (id) => setAbierta((cur) => (cur === id ? null : id)) }}>
      {children}
    </Contexto.Provider>
  );
}

const idDelCuerpo = (id: string) => `sesion-${id}-cuerpo`;

/** El botón del héroe que abre o cierra la sesión. Sin acordeón (una sola sesión), nada. */
export function BotonDelAcordeon({ id, titulo, className }: { id: string; titulo: string; className?: string }) {
  const acordeon = useContext(Contexto);
  if (!acordeon) return null;
  const abierta = acordeon.abierta === id;
  return (
    <button
      type="button"
      aria-expanded={abierta}
      aria-controls={idDelCuerpo(id)}
      onClick={() => acordeon.alternar(id)}
      className={cn(
        "pulsable mt-3 -mb-1 inline-flex min-h-11 items-center gap-1.5 rounded-full text-[length:var(--fs-4)] font-bold text-[color:var(--color-fg)]",
        className,
      )}
    >
      {abierta ? "Plegar la sesión" : "Ver la sesión"}
      <span className="sr-only">: {titulo}</span>
      <ChevronDown
        aria-hidden
        className={cn("size-4 transition-transform duration-[var(--dur-base)]", abierta && "rotate-180")}
      />
    </button>
  );
}

/**
 * Lo plegable de la sesión. `display: contents` abierto (sus hijos siguen
 * siendo piezas de la rejilla de la tarjeta, `.sesion` en el CSS) y
 * `hidden` plegado.
 */
export function CuerpoDelAcordeon({ id, children }: { id: string; children: ReactNode }) {
  const acordeon = useContext(Contexto);
  const abierta = !acordeon || acordeon.abierta === id;
  return (
    <div id={idDelCuerpo(id)} hidden={!abierta} className={abierta ? "contents" : "hidden"} data-cuerpo-de-sesion>
      {children}
    </div>
  );
}
