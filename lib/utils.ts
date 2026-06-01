import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * cn — combina clases condicionales (clsx) y resuelve conflictos de Tailwind
 * (tailwind-merge). Patrón estándar de shadcn/ui adaptado a Tailwind 4.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
