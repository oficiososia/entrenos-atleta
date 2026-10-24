/**
 * CÓMO ACABÓ EL ALTA — traduce el `?icu=…` con el que vuelve el callback a algo
 * que el atleta entienda. PURO (sin red, sin BD, sin sesión).
 *
 * ── EL AGUJERO QUE ESTO TAPA (medido el 2026-08-29) ─────────────────────────
 * Las dos rutas del OAuth redirigen SIEMPRE (desde el 24-oct a `/integraciones`; antes a `/ajustes`) con el desenlace en la
 * URL — `?icu=conectado`, `?icu=fallo-token`, `?icu=denegado`… ocho valores
 * distintos, escritos uno a uno y con cuidado. Y **`/ajustes` no leía el
 * parámetro**: los ocho se tiraban.
 *
 * O sea que el atleta pulsaba «Conectar con intervals.icu», daba una vuelta por
 * su web, volvía… y veía la misma pantalla de antes. Sin «listo», sin «no ha
 * podido ser», sin nada. Si salía bien, la tarjeta cambiaba sola y con suerte
 * lo notaba; si salía mal, no había NINGUNA forma de saberlo, ni siquiera para
 * quien lo estuviera depurando. Un callejón sin salida silencioso.
 *
 * Está aparte de la pantalla, y puro, por lo de siempre en esta casa: los ocho
 * desenlaces se pueden probar sin levantar Next ni fingir una sesión.
 *
 * ── LA VOZ ──────────────────────────────────────────────────────────────────
 * Esta app le habla al ATLETA y le habla de TÚ. Y cada mensaje dice qué hacer
 * ahora: un error que no dice el siguiente paso deja al atleta igual de parado
 * que no decir nada.
 */

/** Los desenlaces que escriben `authorize/route.ts` y `callback/route.ts`. */
export type DesenlaceAlta =
  | "conectado"
  | "denegado"
  | "estado-invalido"
  | "sin-alta"
  | "sin-atleta"
  | "fallo-token"
  | "sin-id"
  | "fallo-guardar";

export interface AvisoDeAlta {
  tono: "exito" | "aviso" | "error";
  mensaje: string;
  /**
   * ¿Tiene sentido que vuelva a darle al botón? Se usa para enseñar «Vuelve a
   * intentarlo» solo cuando de verdad puede salir distinto: repetir un alta que
   * todavía no existe no arregla nada y hace que la app parezca rota.
   */
  reintentable: boolean;
}

const AVISOS: Record<DesenlaceAlta, AvisoDeAlta> = {
  conectado: {
    tono: "exito",
    mensaje:
      "Cuenta de intervals.icu conectada. Tu entrenador ya puede enviarte la semana.",
    reintentable: false,
  },
  denegado: {
    tono: "aviso",
    // Denegar es una respuesta legítima, no un fallo: el tono lo dice.
    mensaje:
      "No has dado el permiso, así que no se ha conectado nada. Puedes hacerlo cuando quieras.",
    reintentable: true,
  },
  "estado-invalido": {
    tono: "error",
    // El `state` de un solo uso caducó (10 min) o la vuelta no cuadró. Casi
    // siempre es haber dejado la pestaña abierta demasiado tiempo.
    mensaje:
      "La conexión ha caducado por el camino. Vuelve a darle al botón y termina sin dejarlo a medias.",
    reintentable: true,
  },
  "sin-alta": {
    tono: "aviso",
    // El caso de HOY: no hay `INTERVALS_ICU_CLIENT_ID`. No es culpa suya y
    // volver a intentarlo no cambia nada, así que no se le ofrece.
    mensaje:
      "Todavía no podemos conectar con intervals.icu desde aquí. Mientras tanto, sigue los pasos de abajo.",
    reintentable: false,
  },
  "sin-atleta": {
    tono: "error",
    mensaje:
      "Tu cuenta todavía no está enlazada con tu entrenador. Díselo y lo enlaza en un momento.",
    reintentable: false,
  },
  "fallo-token": {
    tono: "error",
    mensaje:
      "intervals.icu no ha aceptado la autorización. Vuelve a intentarlo dentro de un rato.",
    reintentable: true,
  },
  "sin-id": {
    tono: "error",
    // Sin id no se puede publicar nada: no se guarda un permiso cojo.
    mensaje:
      "No hemos podido leer tu cuenta de intervals.icu, así que no se ha guardado el permiso. Comprueba que has entrado con la cuenta correcta.",
    reintentable: true,
  },
  "fallo-guardar": {
    tono: "error",
    mensaje:
      "El permiso llegó bien pero no se pudo guardar. Vuelve a intentarlo; si sigue igual, avisa a tu entrenador.",
    reintentable: true,
  },
};

/**
 * El aviso que toca, o `null` si en la URL no venía ninguno (la visita normal a
 * ajustes). Un valor desconocido también devuelve `null`: no se le enseña al
 * atleta un código interno que no significa nada para él.
 */
export function avisoDeAlta(valor: string | null | undefined): AvisoDeAlta | null {
  if (!valor) return null;
  return AVISOS[valor as DesenlaceAlta] ?? null;
}
