import {
  Bike,
  Footprints,
  Waves,
  Activity,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import { forwardRef } from "react";

import { DISCIPLINE_BG, DISCIPLINE_TEXT } from "@/lib/design/tokens";
import type { DisciplineCode } from "@/lib/workouts/stringify";

/**
 * Mapea la disciplina interna a un icono de Lucide.
 * Sustituye los emojis 🏊 🚴 🏃 que usábamos antes.
 */
export const SPORT_ICON: Record<DisciplineCode, LucideIcon> = {
  natacion: Waves,
  ciclismo: Bike,
  carrera: Footprints,
};

/**
 * Color e icono de fondo por disciplina. Son RE-EXPORTS de
 * `lib/design/tokens.ts` con los nombres que ya usan los consumidores: la
 * fuente es el token, no este fichero.
 *
 * Antes eran `text-sky-500` / `text-orange-500` / `text-emerald-500`, sin
 * variante oscura y con la bici heredando el naranja de marca. Los tokens
 * `--discipline-*` traen par claro/oscuro y desacoplan la bici de la marca.
 */
export const SPORT_COLOR = DISCIPLINE_TEXT;

export const SPORT_BG = DISCIPLINE_BG;

export interface SportIconProps extends LucideProps {
  discipline: DisciplineCode | null;
}

/**
 * Icono de deporte con su color por defecto. Si no hay disciplina conocida,
 * muestra un icono genérico (Activity).
 */
export const SportIcon = forwardRef<SVGSVGElement, SportIconProps>(
  function SportIcon({ discipline, className, ...rest }, ref) {
    const Icon = discipline ? SPORT_ICON[discipline] : Activity;
    return <Icon ref={ref} className={className} {...rest} />;
  },
);
