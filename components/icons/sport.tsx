import { Activity } from "lucide-react";

import { Icon, type IconProps, type NombreIcono } from "@/components/ui/icon";
import { DISCIPLINE_BG, DISCIPLINE_TEXT } from "@/lib/design/tokens";
import type { DisciplineCode } from "@/lib/workouts/stringify";

/**
 * Mapea la disciplina interna a su icono del set de Nexo
 * (`components/ui/icon.tsx`). Antes eran los Waves/Bike/Footprints de lucide,
 * y antes aún, los emojis 🏊 🚴 🏃.
 */
export const SPORT_ICON: Record<DisciplineCode, NombreIcono> = {
  natacion: "natacion",
  ciclismo: "ciclismo",
  carrera: "carrera",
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

export interface SportIconProps extends Omit<IconProps, "name"> {
  discipline: DisciplineCode | null;
}

/**
 * Icono de deporte. Si no hay disciplina conocida, muestra el genérico
 * `Activity` de lucide: el set de Nexo no tiene un «deporte cualquiera» y aquí
 * no se inventan iconos. Ese respaldo va al mismo trazo que los de Nexo.
 */
export function SportIcon({ discipline, size, strokeWidth = 1.75, title, ...rest }: SportIconProps) {
  if (discipline) {
    return (
      <Icon
        name={SPORT_ICON[discipline]}
        size={size}
        strokeWidth={strokeWidth}
        title={title}
        {...rest}
      />
    );
  }
  return <Activity size={size} strokeWidth={strokeWidth} aria-label={title} {...rest} />;
}
