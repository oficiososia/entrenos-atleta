/**
 * tipo-si-aporta.ts — el tipo de una actividad («Trail», «Gravel», «Bici
 * indoor») SOLO cuando dice algo que no digan ya el icono de la disciplina y el
 * nombre. «Bici» al lado de «Bici 1h30 Z2» se repite, y «Carrera» o
 * «Natación» los dice el icono en su color.
 *
 * Lo usan la tarjeta de la lista (`components/actividades/activity-card.tsx`)
 * y la cabecera del detalle (`app/(app)/actividades/[id]/page.tsx`). Puro.
 */
import { sportLabel, sportToDiscipline } from "@/lib/actividades/discipline";

/** Las etiquetas que son la disciplina sin más: el icono ya las dice. */
const GENERICAS = new Set(["Carrera", "Bici", "Natación"]);

export function tipoSiAporta(sport: string | null, nombre: string | null): string | null {
  const tipo = sportLabel(sport);
  if (sportToDiscipline(sport) != null && GENERICAS.has(tipo)) return null;
  if (nombre && nombre.toLocaleLowerCase("es").includes(tipo.toLocaleLowerCase("es"))) return null;
  return tipo;
}
