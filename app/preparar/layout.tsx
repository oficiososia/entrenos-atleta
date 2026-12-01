import type { ReactNode } from "react";

import { ProteccionBots } from "@/components/preparacion-carrera/proteccion-bots";

/**
 * `/preparar/*` — la página pública de «Preparar carrera» (cada página llama
 * a `exigirPaginaPublica` o, el formulario de `/preparar/<entrenador>/<carrera>`,
 * a `exigirFormularioDelEntrenador`: 404 si está apagada). El layout solo carga la protección
 * contra bots (Vercel BotID) para los envíos de estas páginas.
 */

export default function LayoutDePrepararCarrera({ children }: { children: ReactNode }) {
  return (
    <>
      <ProteccionBots />
      {children}
    </>
  );
}
