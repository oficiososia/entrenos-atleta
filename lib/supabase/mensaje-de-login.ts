/**
 * mensaje-de-login.ts — el error de `signInWithPassword` dicho al atleta, en
 * español y con qué hacer. PURO; lo prueba `mensaje-de-login.test.ts`.
 *
 * Por qué (25-oct): con una contraseña mal la pantalla decía «Invalid login
 * credentials», tal cual lo devuelve Supabase Auth.
 */

/**
 * Lo que se dice cuando el correo y la contraseña no casan. No dice cuál de
 * los dos falla ni si la cuenta existe. La pantalla lo compara para marcar el
 * campo de la contraseña, que es el que hay que volver a escribir.
 */
export const NO_COINCIDEN = "El correo o la contraseña no coinciden. Revisa los dos o recupera la contraseña.";

export function mensajeDeLogin(error: { code?: string | null; status?: number | null; message?: string | null }): string {
  const code = error.code ?? "";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(error.message ?? "")) {
    return NO_COINCIDEN;
  }
  if (code === "email_not_confirmed") {
    return "Todavía no has puesto tu contraseña: abre el enlace que te mandó tu entrenador.";
  }
  if (error.status === 429 || code === "over_request_rate_limit") {
    return "Demasiados intentos. Espera un minuto y vuelve a probar.";
  }
  return "No hemos podido entrar. Vuelve a probar.";
}
