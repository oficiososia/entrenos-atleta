/**
 * BANDERAS DE LA FICHA DE LA SESIÓN (23-dic-2026).
 *
 * `RODILLO_EN_LA_FICHA`: el interruptor «Fuera / Rodillo» de la sesión de
 * bici. APAGADO por defecto: las constantes de la conversión
 * (`REGLAS_DEL_RODILLO`, `lib/workouts/bici-a-rodillo.ts`) esperan el visto
 * bueno del entrenador. Apagada, la ficha enseña solo la sesión de fuera, sin
 * interruptor. Se enciende con `NEXT_PUBLIC_RODILLO_EN_LA_FICHA=1`.
 */
export const RODILLO_EN_LA_FICHA = process.env.NEXT_PUBLIC_RODILLO_EN_LA_FICHA === "1";
