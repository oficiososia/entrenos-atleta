// ESPEJO de entrenos-online/lib/utils.ts — idéntico. Un arreglo aquí debe llevarse allí (y al revés).
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * cn — combina clases condicionales (clsx) y resuelve conflictos de Tailwind
 * (tailwind-merge). Patrón estándar de shadcn/ui adaptado a Tailwind 4.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
