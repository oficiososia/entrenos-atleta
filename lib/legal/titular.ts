/**
 * QUIÉN ES QUIÉN en lo legal del producto — el ÚNICO sitio.
 *
 * Lo leen la política de privacidad (`app/privacidad`), los términos de uso
 * (`app/terminos`) y el consentimiento de salud del alta
 * (`lib/altas/cuestionario.ts`). La app del entrenador no tiene copia: sus
 * rutas `/privacy` y `/terms` redirigen a las de aquí.
 *
 * Dos papeles, y no son el mismo (RGPD arts. 4.7, 4.8 y 28):
 *
 *  · RESPONSABLE del tratamiento: el ENTRENADOR. Decide para qué se usan los
 *    datos de sus atletas (entrenarlos). Decisión del dueño, 20-oct-2026.
 *  · ENCARGADOS del tratamiento y titulares de la plataforma: DOS personas
 *    físicas, co-titulares, con la marca OficiosOsIA (dicho por el dueño,
 *    24-oct-2026). Operan la plataforma y piden las altas de API. Tratan los
 *    datos por cuenta del entrenador, con el contrato de
 *    `docs/legal/contrato-encargo.md` (repo entrenos-online; a 1-nov-2026, un
 *    borrador SIN FIRMAR: lo que falta, en `docs/legal/PENDIENTE-responsable.md`).
 *
 * Los mismos nombres van en el aviso legal de la web de OficiosOsIA
 * (`site/legal.html`) y en los formularios de alta: si cambian aquí, cambian
 * allí. Los corchetes los rellena el dueño (los NIF no salen en la app: no los
 * exige el RGPD art. 13.1.a, sí el aviso legal de la web). Mientras quede
 * alguno, la política y los términos NO están listos para publicarse ni para
 * declararse en un alta (`datosLegalesCompletos`).
 *
 * Hoy NO hay ánimo de lucro (dicho por el dueño, 23-oct-2026): el producto es
 * gratuito para el entrenador y sus atletas. Si eso cambia, cambian los
 * términos, la respuesta del alta de Garmin (§5.2(e) de su acuerdo) y
 * probablemente la forma jurídica de los titulares.
 */

/** El entrenador: nombre con el que se identifica ante sus atletas. */
export const RESPONSABLE_NOMBRE = "Borja Langarica Gines";

/** Los dos co-titulares de la plataforma (encargados del tratamiento). */
export const TITULARES = [
  "Miguel Benito Castellanos",
  "Pablo Antonio Candela Córcoles",
] as const;

/** Los titulares dichos en una frase: «A y B». */
export const OPERADOR_NOMBRE = TITULARES.join(" y ");

/** Marca con la que se presentan los titulares. */
export const OPERADOR_MARCA = "OficiosOsIA";

/**
 * Correo para TODO: los datos de los atletas, los términos, la web y los
 * avisos de los programas de API (dado por el dueño el 24-oct-2026; sustituye
 * al correo personal y a `hola@oficiososia.com`, cuyo dominio no existe).
 * Cambiarlo cambia el texto del consentimiento de salud: subir
 * `CONSENTIMIENTO_VERSION` en `lib/altas/cuestionario.ts`.
 */
export const CONTACTO_DATOS = "oficiososia@gmail.com";

/** Ciudad cuyos juzgados se citan en los términos (la del domicilio de los titulares). */
export const CIUDAD_TITULAR = "Logroño";

/** ¿Quedan corchetes por rellenar? Mientras sí, nada de esto se publica ni se declara. */
export function datosLegalesCompletos(): boolean {
  return ![RESPONSABLE_NOMBRE, ...TITULARES, CIUDAD_TITULAR].some((v) =>
    v.includes("["),
  );
}
