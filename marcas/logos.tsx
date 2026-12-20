/**
 * Los LOGOS de cada kit de marca (la parte con React de `marcas/`).
 *
 * Cada marca da dos piezas con la MISMA interfaz que las de Nexo: el logotipo
 * (`Logo`, con `size` = cuerpo de letra) y el símbolo solo (`Simbolo`, con
 * `size` = lado en px). Los tonos (`NexoTone`) son los del handoff de Nexo y
 * significan lo mismo en todas las marcas: `cielo` sobre la cabecera,
 * `invertido` sobre un relleno de tinta, `brass` sobre el acento, etc.
 *
 * Quien pinta un logo usa `components/brand/logo-de-marca.tsx`, nunca un logo
 * concreto: así cada despliegue lleva el suyo.
 */
import type { ComponentType } from "react";

import { NexoLogo, NexoSimbolo, type NexoTone } from "@/components/brand/nexo-logo";
import { LogoTritones, SimboloTritones } from "./tritones-rioja/logo";

export type PropsDeLogo = { size?: number; tone?: NexoTone; className?: string };
export type PropsDeSimbolo = PropsDeLogo & { etiqueta?: string };

export type LogosDeMarca = {
  Logo: ComponentType<PropsDeLogo>;
  Simbolo: ComponentType<PropsDeSimbolo>;
};

export const LOGOS: Record<string, LogosDeMarca> = {
  nexo: { Logo: NexoLogo, Simbolo: NexoSimbolo },
  "tritones-rioja": { Logo: LogoTritones, Simbolo: SimboloTritones },
};
