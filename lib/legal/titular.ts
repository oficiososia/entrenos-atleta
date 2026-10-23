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
 *  · ENCARGADO del tratamiento y titular de la plataforma: quien la opera y
 *    pide las altas de API (intervals.icu, Garmin). Trata los datos por cuenta
 *    del entrenador, con el contrato de `docs/legal/contrato-encargo.md`
 *    (repo entrenos-online).
 *
 * Los corchetes los rellena el dueño. Mientras quede alguno, la política y los
 * términos NO están listos para publicarse ni para declararse en un alta
 * (`datosLegalesCompletos`).
 *
 * Hoy NO hay ánimo de lucro (dicho por el dueño, 23-oct-2026): el producto es
 * gratuito para el entrenador y sus atletas. Si eso cambia, cambian los
 * términos, la respuesta del alta de Garmin (§5.2(e) de su acuerdo) y
 * probablemente la forma jurídica del titular.
 */

/** El entrenador: nombre con el que se identifica ante sus atletas. */
export const RESPONSABLE_NOMBRE = "[Nombre y apellidos del entrenador]";

/**
 * Titular de la plataforma (encargado). Persona física o entidad. Si es persona
 * física, basta nombre y apellidos: la política de privacidad no exige publicar
 * el DNI (RGPD art. 13.1.a pide identidad y contacto).
 */
export const OPERADOR_NOMBRE = "[Nombre y apellidos o razón social del titular]";

/** Marca con la que se presenta el titular. */
export const OPERADOR_MARCA = "OficiosOsIA";

/**
 * Correo para TODO lo de datos y para los avisos de los programas de API.
 * Dado por el dueño el 20-oct-2026. Debería ser de dominio propio antes del
 * alta de Garmin (lista de `docs/specs/apis-integracion/garmin/alta-starter.md`).
 */
export const CONTACTO_DATOS = "miguelbenito2003@gmail.com";

/** Ciudad cuyos juzgados se citan en los términos (la del domicilio del titular). */
export const CIUDAD_TITULAR = "[ciudad]";

/** ¿Quedan corchetes por rellenar? Mientras sí, nada de esto se publica ni se declara. */
export function datosLegalesCompletos(): boolean {
  return ![RESPONSABLE_NOMBRE, OPERADOR_NOMBRE, CIUDAD_TITULAR].some((v) =>
    v.includes("["),
  );
}
