"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

import { tocaRefrescar } from "@/lib/ui/refresco-al-volver";

/**
 * Al volver a la app (pestaña otra vez a la vista, o la ventana al foco),
 * `router.refresh()` de la pantalla actual si hace 5 minutos o más que se
 * cargó: lo decide `tocaRefrescar` (`lib/ui/refresco-al-volver.ts`). Como
 * mucho una lectura por pantalla cada 5 minutos, y ninguna si nada cambia de
 * visible. No pinta nada. Lo monta `app-shell-wrapper.tsx`.
 */
export function RefrescarAlVolver() {
  const router = useRouter();
  const pathname = usePathname();
  // Cuándo se cargó o refrescó cada pantalla (por ruta).
  const ultimos = useRef(new Map<string, number>());

  // Llegar a una pantalla ya trae sus datos: cuenta como carga.
  useEffect(() => {
    ultimos.current.set(pathname, Date.now());
  }, [pathname]);

  useEffect(() => {
    const alVolver = () => {
      const ahora = Date.now();
      const activo = document.activeElement;
      const escribiendo =
        activo instanceof HTMLTextAreaElement ||
        (activo instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range"].includes(activo.type)) ||
        (activo instanceof HTMLElement && activo.isContentEditable);
      if (
        !tocaRefrescar({
          ultimo: ultimos.current.get(pathname),
          ahora,
          visible: document.visibilityState === "visible",
          enLinea: navigator.onLine,
          escribiendo,
        })
      ) {
        return;
      }
      // Se apunta ANTES de pedir: `visibilitychange` y `focus` llegan juntos y
      // el segundo ya no pasa.
      ultimos.current.set(pathname, ahora);
      router.refresh();
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, [pathname, router]);

  return null;
}
