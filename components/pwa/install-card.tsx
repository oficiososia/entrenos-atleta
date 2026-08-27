"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Download, Share, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Tarjeta "Instala la app" — explica cómo añadir la PWA a la pantalla de
 * inicio.
 *
 * Tres decisiones que sostienen todo el componente:
 *
 * 1. Son INSTRUCCIONES, no un botón mágico. Safari en iOS/iPadOS —el caso que
 *    más nos importa: atletas con el móvil en la mano— no implementa
 *    `beforeinstallprompt` y nunca lo hará. Un botón "Instalar" ahí sería un
 *    botón que no hace nada. El botón real solo aparece si el navegador nos
 *    entrega el evento (Chrome/Edge en Android y escritorio), como mejora
 *    progresiva ENCIMA del texto, que es siempre el suelo.
 *
 * 2. Si la app YA está instalada, no se renderiza nada. Ver la receta de
 *    instalación desde dentro de la app instalada es ruido puro.
 *
 * 3. El estado "¿instalada?" vive fuera de React (`matchMedia`), así que se
 *    lee con `useSyncExternalStore`. Su `getServerSnapshot` devuelve
 *    `"unknown"`, y con eso el primer render —servidor e hidratación— pinta
 *    `null`: ni desajuste de hidratación ni parpadeo de la tarjeta.
 */

/** El evento que Chromium dispara antes de ofrecer la instalación. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Platform = "ios" | "android" | "unknown";

/** `unknown` = todavía en el servidor / hidratando: no sabemos nada. */
type InstallState = "unknown" | "installed" | "installable";

const STANDALONE_QUERY = "(display-mode: standalone)";

/**
 * Chrome dispara `appinstalled` pero la pestaña que lanzó la instalación
 * SIGUE en modo navegador, así que `display-mode: standalone` no cambia ahí.
 * Se recuerda aparte para poder ocultar la tarjeta igualmente.
 */
let appInstalledSeen = false;

/**
 * ¿Corre la app como app instalada?
 *
 * `display-mode: standalone` cubre Android y el escritorio. iOS solo lo
 * soporta desde Safari 16.4, así que se mantiene el `navigator.standalone`
 * propietario de Apple como red de seguridad para versiones anteriores.
 */
function detectInstalled(): boolean {
  const byDisplayMode =
    typeof window.matchMedia === "function" &&
    window.matchMedia(STANDALONE_QUERY).matches;
  const iosLegacy =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return byDisplayMode || iosLegacy;
}

function getInstallSnapshot(): InstallState {
  return appInstalledSeen || detectInstalled() ? "installed" : "installable";
}

function getServerInstallSnapshot(): InstallState {
  return "unknown";
}

/** Se resuscribe a `matchMedia` para reaccionar en vivo a la instalación. */
function subscribeInstall(onStoreChange: () => void): () => void {
  const mql =
    typeof window.matchMedia === "function"
      ? window.matchMedia(STANDALONE_QUERY)
      : null;
  const onAppInstalled = () => {
    appInstalledSeen = true;
    onStoreChange();
  };
  mql?.addEventListener("change", onStoreChange);
  window.addEventListener("appinstalled", onAppInstalled);
  return () => {
    mql?.removeEventListener("change", onStoreChange);
    window.removeEventListener("appinstalled", onAppInstalled);
  };
}

/**
 * Plataforma por user agent. El caso peliagudo es iPadOS: desde la versión 13
 * se anuncia como "Macintosh", así que se distingue de un Mac de verdad por
 * tener puntos táctiles (`maxTouchPoints > 1`).
 */
function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const isIpadOs = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPad|iPhone|iPod/.test(ua) || isIpadOs) return "ios";
  if (/Android/.test(ua)) return "android";
  // Escritorio, o algo que no sabemos leer: mostramos las dos recetas.
  return "unknown";
}

export function InstallCard() {
  const installState = useSyncExternalStore(
    subscribeInstall,
    getInstallSnapshot,
    getServerInstallSnapshot,
  );
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  // Mejora progresiva: solo los navegadores que disparan el evento tendrán
  // botón. Los que no (Safari), se quedan con las instrucciones.
  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      // Sin `preventDefault()` Chrome pinta su propio mini-infobar; lo
      // guardamos para dispararlo desde NUESTRO botón.
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferredPrompt(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // El navegador puede rechazar el prompt (ya consumido, gesto perdido).
      // No hay nada que contarle al atleta: las instrucciones siguen ahí.
    }
    // El evento es de un solo uso: una vez lanzado ya no sirve.
    setDeferredPrompt(null);
  }, [deferredPrompt]);

  // `unknown` = servidor/hidratación; `installed` = no hay nada que pedir.
  if (installState !== "installable") return null;

  // A partir de aquí ya estamos en el cliente montado: leer el UA es seguro.
  const platform = detectPlatform();
  const showIos = platform === "ios" || platform === "unknown";
  const showAndroid = platform === "android" || platform === "unknown";

  return (
    <Card>
      <CardHeader className="flex-row items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Smartphone
            className="size-5 text-[color:var(--color-brand)]"
            aria-hidden
          />
        </span>
        <div className="flex flex-1 flex-col gap-1">
          <CardTitle>Instala la app</CardTitle>
          {/* Rediseño por ancho: ESTA era la línea más larga de todo `/ajustes`
              —86 caracteres en 535px a 1440px de ventana, con el `max-w-2xl`
              todavía puesto (tests/reports/anchos-BASE.json)— y a 834px de
              tablet, donde el lienzo da 786px útiles, se iba a 109.

              60ch (`--layout-measure-desc`) es el token que existe justo para
              una descripción debajo de un título. Ojo con la aritmética, que
              no es la que parece: el `ch` de la Geist mide 0,663em, así que
              60ch son ~90 caracteres de texto corrido, no 60. En `sm:` porque
              por debajo de 640px no se toca nada — a 390px este texto solo
              dispone de ~300px y el tope no llega a morder. */}
          <CardDescription className="sm:max-w-[var(--layout-measure-desc)]">
            Añádela a tu pantalla de inicio: se abre a pantalla completa,
            arranca más rápido y es lo que permite recibir los avisos de
            entrenos.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        <div className="flex flex-col gap-4">
          {deferredPrompt && (
            <div>
              <Button variant="brand" size="md" onClick={handleInstall}>
                <Download className="size-4" aria-hidden />
                Instalar
              </Button>
            </div>
          )}

          {showIos && (
            <PlatformSteps
              title="En iPhone o iPad (Safari)"
              steps={[
                <>
                  Toca{" "}
                  <span className="inline-flex items-center gap-1 font-medium text-[color:var(--color-fg)]">
                    <Share className="size-3.5" aria-hidden />
                    Compartir
                  </span>{" "}
                  en la barra del navegador.
                </>,
                <>
                  Elige{" "}
                  <strong className="font-medium text-[color:var(--color-fg)]">
                    Añadir a pantalla de inicio
                  </strong>{" "}
                  y confirma.
                </>,
              ]}
            />
          )}

          {showAndroid && (
            <PlatformSteps
              title="En Android (Chrome)"
              steps={[
                <>
                  Abre el{" "}
                  <strong className="font-medium text-[color:var(--color-fg)]">
                    menú del navegador
                  </strong>{" "}
                  (los tres puntos).
                </>,
                <>
                  Elige{" "}
                  <strong className="font-medium text-[color:var(--color-fg)]">
                    Instalar aplicación
                  </strong>{" "}
                  y confirma.
                </>,
              ]}
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Receta por plataforma — mismo patrón de pasos que la tarjeta de intervals   */
/* -------------------------------------------------------------------------- */

function PlatformSteps({
  title,
  steps,
}: {
  title: string;
  steps: ReactNode[];
}) {
  // `h4` porque el título de la tarjeta (`CardTitle`) ya es un `h3`: esto
  // cuelga de él, no compite con él.
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-sm font-semibold text-[color:var(--color-fg)]">
        {title}
      </h4>
      <ol className="flex flex-col gap-2">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-brand-soft)] text-xs font-semibold text-[color:var(--color-brand)]">
              {i + 1}
            </span>
            <span className="pt-0.5 text-sm text-[color:var(--color-fg-muted)]">
              {step}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
