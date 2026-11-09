/**
 * LOS TOPES DE TEXTO de los campos de Nexo, UN sitio: el cliente los pone en
 * `maxLength` y el servidor los vuelve a comprobar (QA 8-nov N-05 y 9-nov
 * MAS-07: había campos que aceptaban 5.000 caracteres). El chat (2.000), el
 * alta (40) y «Dónde entrenar» (300) tienen los suyos junto a su esquema.
 */

/** Máximo de caracteres de la nota al entrenador (QA 8-nov, N-05: aceptaba 6000 y más). */
export const LIMITE_NOTA = 1000;

/** Un email (RFC 5321: 254 caracteres como mucho). */
export const LIMITE_EMAIL = 254;

/** La contraseña: Supabase (bcrypt) no mira más allá de 72 bytes. */
export const LIMITE_CONTRASENA = 72;

/** Un ritmo «mm:ss» (o segundos sueltos): 5 caracteres. */
export const LIMITE_RITMO = 5;

/** El buscador de municipio (`buscarLocalidad`). */
export const LIMITE_BUSQUEDA_MUNICIPIO = 80;

/** La palabra de confirmación de «Borrar mi cuenta», con holgura. */
export const LIMITE_CONFIRMACION = 40;
