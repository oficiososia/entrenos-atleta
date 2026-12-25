import { Annoyed, Frown, Laugh, Meh, Smile, type LucideIcon, type LucideProps } from "lucide-react";

/**
 * La sensación de un entreno («Cómo te ha ido»), en icono de línea en vez de
 * emoji: los emojis cambian de dibujo según el sistema y desentonaban con el
 * resto de la app (rediseño, 25-oct). La escala va de ceño a carcajada.
 * La usan la hoja de feedback, la tarjeta de Hoy y la ficha de la sesión.
 */
const ICONO: Record<string, LucideIcon> = {
  very_bad: Frown,
  bad: Annoyed,
  normal: Meh,
  good: Smile,
  very_good: Laugh,
};

export function IconoDeSensacion({ sensacion, ...props }: { sensacion: string } & LucideProps) {
  const Icono = ICONO[sensacion];
  return Icono ? <Icono aria-hidden {...props} /> : null;
}
