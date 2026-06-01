import {
  Bike,
  Footprints,
  Waves,
  Activity,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import { forwardRef } from "react";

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

export const SPORT_COLOR: Record<DisciplineCode, string> = {
  natacion: "text-sky-500",
  ciclismo: "text-orange-500",
  carrera: "text-emerald-500",
};

export const SPORT_BG: Record<DisciplineCode, string> = {
  natacion: "bg-sky-500/10",
  ciclismo: "bg-orange-500/10",
  carrera: "bg-emerald-500/10",
};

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
