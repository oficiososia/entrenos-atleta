/**
 * Cuándo recargar la app al llegar una versión nueva. La usa
 * `components/pwa/actualizador.tsx` al saltar `controllerchange` (el service
 * worker nuevo ha tomado el control) y en cada cambio de ruta. La decisión
 * (`decidirRecarga`) es PURA.
 *
 * - Si la página no tenía service worker antes, el `controllerchange` es el
 *   de la PRIMERA instalación (clients.claim), no una versión nueva: nada.
 * - Si la página YA es la de la versión que acaba de entrar, nada: al abrir la
 *   app tras un despliegue el HTML viene siempre de la red (el service worker
 *   no lo guarda), así que esa página ya es la nueva y recargarla solo repetía
 *   la carga entera (RED-01, 26-dic-2026).
 * - Si no se sabe alguna de las dos versiones, se trata como vieja: recargar de
 *   más cuesta una carga; quedarse con trozos viejos, una pantalla rota.
 * - Si hay un formulario a medias, no se recarga encima: se espera a la
 *   siguiente navegación.
 */

export type Decision = "recargar" | "esperar" | "nada";

/** `VERSION_APP` sin versión de verdad (`lib/pwa/version.ts`): no sirve para comparar. */
const SIN_VERSION = "dev";

export function decidirRecarga(s: {
  habiaControlador: boolean;
  formularioAMedias: boolean;
  /** La versión con la que se construyó esta página (`VERSION_APP`). */
  versionDeLaPagina: string | null;
  /** La que dice el service worker que acaba de entrar; `null` si no contesta. */
  versionNueva: string | null;
}): Decision {
  if (!s.habiaControlador) return "nada";
  if (s.versionNueva && s.versionNueva !== SIN_VERSION && s.versionNueva === s.versionDeLaPagina) return "nada";
  return s.formularioAMedias ? "esperar" : "recargar";
}

/** Lo que se espera a que el service worker nuevo diga su versión. */
export const ESPERA_DE_LA_VERSION_MS = 2_000;

/**
 * Le pregunta su versión al service worker (`{tipo: "version"}` por un
 * `MessageChannel`, lo contesta `lib/pwa/service-worker.ts`). `null` si no hay,
 * si no contesta a tiempo o si contesta otra cosa. Nunca lanza.
 */
export function preguntarVersion(
  sw: Pick<ServiceWorker, "postMessage"> | null,
  esperaMs: number = ESPERA_DE_LA_VERSION_MS,
): Promise<string | null> {
  if (!sw) return Promise.resolve(null);
  return new Promise((resolver) => {
    let canal: MessageChannel | null = null;
    const terminar = (version: string | null) => {
      clearTimeout(plazo);
      canal?.port1.close();
      resolver(version);
    };
    const plazo = setTimeout(() => terminar(null), esperaMs);
    try {
      canal = new MessageChannel();
      canal.port1.onmessage = (e: MessageEvent) => terminar(typeof e.data === "string" && e.data ? e.data : null);
      sw.postMessage({ tipo: "version" }, [canal.port2]);
    } catch {
      terminar(null);
    }
  });
}

/** Cada cuánto se pregunta, con la app delante, si hay versión nueva. */
export const INTERVALO_COMPROBACION_MS = 30 * 60 * 1000;
