"use client";

import { BotIdClient } from "botid/client";

/**
 * EL LADO DEL NAVEGADOR DE VERCEL BOTID (decisión D1 del dueño;
 * entrenos-online/docs/specs/preparar-carrera/SEGURIDAD-FORMULARIO.md §2):
 * adjunta su reto a los POST de la página pública (las server actions del
 * formulario se envían por fetch a `/preparar/<entrenador>/<clave>`), y el servidor lo
 * comprueba con `checkBotId()` (`lib/preparacion-carrera/anti-bots.ts`). Solo
 * en `app/preparar/` (su layout): el resto de Nexo no carga el script.
 */
const RUTAS_PROTEGIDAS = [{ path: "/preparar/*", method: "POST" }];

export function ProteccionBots() {
  return <BotIdClient protect={RUTAS_PROTEGIDAS} />;
}
