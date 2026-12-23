import "server-only";

import { cookies } from "next/headers";

import { COOKIE_DEL_TEMA, TEMA_POR_DEFECTO, esTema, type Tema } from "./tema";

/**
 * El tema elegido, leído de la cookie en el servidor. Para las pantallas que
 * ya dependen de la petición (Ajustes: la fila «Apariencia» dice lo elegido
 * desde el primer HTML). NO para el layout raíz: ver `lib/tema/tema.ts`.
 */
export async function leerTemaDeLaPeticion(): Promise<Tema> {
  const valor = (await cookies()).get(COOKIE_DEL_TEMA)?.value;
  return esTema(valor) ? valor : TEMA_POR_DEFECTO;
}
