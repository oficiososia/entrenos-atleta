/**
 * LA BANDEJA DE SALIDA de una conversación, en el cliente y sin backend nuevo.
 *
 * Un mensaje que se manda aparece AL MOMENTO como «Enviando». Si el servidor
 * lo acepta, pasa a enviado y se queda a la vista hasta que el mensaje de
 * verdad (el del servidor, con ese mismo id) entra en el hilo. Si falla, se
 * queda donde estaba, con su texto, diciendo que no se ha enviado y con
 * «Reintentar».
 *
 * Lo que NO hace, a propósito: reenviar solo. Sin conexión, el mensaje falla a
 * la vista y espera a que la persona lo reintente; nada se queda en una cola
 * que mande cosas más tarde sin que nadie lo vea.
 *
 * Reductor puro. El efecto (llamar al servidor) vive en
 * `components/chat/use-envios.ts`.
 */

export type EstadoDelEnvio = "enviando" | "enviado" | "fallo";

export interface Envio<C> {
  /** Clave local, estable entre reintentos. */
  clave: string;
  contenido: C;
  estado: EstadoDelEnvio;
  /** ISO del momento en que se escribió (ordena la burbuja). */
  creadoEn: string;
  /** El id que le dio el servidor al aceptarlo. */
  idServidor: string | null;
  /** Por qué falló, en palabras para la persona. */
  error: string | null;
  intentos: number;
}

export type AccionDeEnvio<C> =
  | { tipo: "encolar"; clave: string; contenido: C; creadoEn: string }
  | { tipo: "enviado"; clave: string; id: string }
  | { tipo: "fallo"; clave: string; error: string }
  | { tipo: "reintentar"; clave: string }
  | { tipo: "descartar"; clave: string };

export function reducirEnvios<C>(envios: readonly Envio<C>[], accion: AccionDeEnvio<C>): Envio<C>[] {
  switch (accion.tipo) {
    case "encolar":
      if (envios.some((e) => e.clave === accion.clave)) return [...envios];
      return [
        ...envios,
        { clave: accion.clave, contenido: accion.contenido, estado: "enviando", creadoEn: accion.creadoEn, idServidor: null, error: null, intentos: 1 },
      ];
    case "enviado":
      return envios.map((e) => (e.clave === accion.clave ? { ...e, estado: "enviado", idServidor: accion.id, error: null } : e));
    case "fallo":
      // Uno ya enviado no vuelve a fallar: una respuesta tardía no lo estropea.
      return envios.map((e) => (e.clave === accion.clave && e.estado !== "enviado" ? { ...e, estado: "fallo", error: accion.error } : e));
    case "reintentar":
      return envios.map((e) => (e.clave === accion.clave && e.estado === "fallo" ? { ...e, estado: "enviando", error: null, intentos: e.intentos + 1 } : e));
    case "descartar":
      return envios.filter((e) => e.clave !== accion.clave);
  }
}

/**
 * Los que aún hay que pintar desde la bandeja: todo menos los enviados cuyo
 * mensaje de verdad ya está en el hilo (`idsEnElHilo`).
 */
export function enviosALaVista<C>(envios: readonly Envio<C>[], idsEnElHilo: ReadonlySet<string>): Envio<C>[] {
  return envios.filter((e) => !(e.idServidor && idsEnElHilo.has(e.idServidor)));
}

export const SIN_CONEXION = "Sin conexión";
