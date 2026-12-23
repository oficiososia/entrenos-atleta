/**
 * Lo que se puede marcar en Disponibilidad: los días, el material y el vaso.
 * Aparte del formulario (que es de cliente) para que `loading.tsx`, que es de
 * servidor, pinte la silueta con las MISMAS opciones y cada hueso mida lo que
 * su opción de verdad.
 */

/** 1 = lunes … 7 = domingo, como en la base. */
export const DIAS = [
  { n: 1, corto: "L", largo: "lunes" },
  { n: 2, corto: "M", largo: "martes" },
  { n: 3, corto: "X", largo: "miércoles" },
  { n: 4, corto: "J", largo: "jueves" },
  { n: 5, corto: "V", largo: "viernes" },
  { n: 6, corto: "S", largo: "sábado" },
  { n: 7, corto: "D", largo: "domingo" },
] as const;

/** Lo que filtra los ejercicios de fuerza en `assign-strength-sessions.ts`. */
export const MATERIAL_GIMNASIO = [
  { clave: "barra", texto: "Barra" },
  { clave: "mancuernas", texto: "Mancuernas" },
  { clave: "maquina", texto: "Máquinas" },
  { clave: "polea", texto: "Polea" },
  { clave: "gomas", texto: "Gomas" },
  { clave: "cajon", texto: "Cajón" },
  { clave: "comba", texto: "Comba" },
  { clave: "barra_fija", texto: "Barra fija" },
  { clave: "rueda", texto: "Rueda" },
] as const;

export const MATERIAL_CAMPO = [
  { clave: "rodillo", texto: "Rodillo" },
  { clave: "bici_exterior", texto: "Bici de carretera" },
  { clave: "potenciometro", texto: "Potenciómetro" },
  { clave: "pulsometro", texto: "Pulsómetro" },
  { clave: "cinta", texto: "Cinta de correr" },
  { clave: "entorno_cuestas", texto: "Cuestas cerca de casa" },
] as const;

export const VASOS = [25, 33, 50] as const;
