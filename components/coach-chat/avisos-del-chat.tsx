"use client";

/**
 * avisos-del-chat.tsx — la franja de la pestaña Coach para activar los avisos
 * de mensajes (Web Push).
 *
 * NO tiene lógica de push propia: usa `usePushOptIn`, la misma máquina de
 * estados que la tarjeta de `/ajustes`. Lo único suyo es QUÉ enseña en cada
 * estado y el «Ahora no»:
 *
 *   · se puede activar (`idle`/`busy`/`error`)   → botón «Activar»
 *   · iPhone/iPad en Safari SIN instalar          → cómo instalar Nexo (en iOS
 *     el navegador no tiene PushManager hasta que la app está en la pantalla
 *     de inicio, así que ahí no hay botón que pulsar)
 *   · permiso bloqueado                           → una línea: se reactiva
 *     desde los ajustes del móvil
 *   · ya activos, sin soporte o sin clave VAPID   → nada (sin la clave, la
 *     tarjeta de Ajustes es la que dice «aún no están disponibles»)
 *
 * «Ahora no» se recuerda en `localStorage` (con try/catch: puede lanzar en una
 * ventana privada); sin él la franja vuelve a salir al abrir la pestaña.
 */

import * as React from "react";
import { Share, SquarePlus } from "lucide-react";

import { Icon } from "@/components/ui/icon";
import { ICONO_EN_LINEA } from "@/components/pwa/descargar-app";
import { usePushOptIn } from "@/components/notifications/use-push-opt-in";
import { isVapidConfigured } from "@/lib/push/subscription";
import { detectarPlataforma, estaInstalada } from "@/lib/pwa/plataforma";

import styles from "./coach-chat.module.css";

const CLAVE_DESCARTADO = "nexo:coach-avisos-descartado";

/* ── «Ahora no», recordado ─────────────────────────────────────────────────── */

const oyentes = new Set<() => void>();
// Si localStorage no deja escribir, al menos esta sesión no vuelve a insistir.
let descartadoEnSesion = false;

function suscribirDescartado(f: () => void) {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

function leerDescartado(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_DESCARTADO) === "1";
  } catch {
    return false;
  }
}

function descartar() {
  try {
    window.localStorage.setItem(CLAVE_DESCARTADO, "1");
  } catch {
    /* sin almacenamiento: se oculta hasta recargar */
  }
  descartadoEnSesion = true;
  oyentes.forEach((f) => f());
}

const snapshotDescartado = () => descartadoEnSesion || leerDescartado();

/* ── ¿iPhone/iPad en el navegador, sin instalar? ──────────────────────────── */

function leerIosSinInstalar(): boolean {
  const ios = detectarPlataforma(navigator.userAgent, navigator.maxTouchPoints) === "ios";
  const instalada = estaInstalada({
    standalone: window.matchMedia?.("(display-mode: standalone)").matches ?? false,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
  return ios && !instalada;
}
const sinSuscripcion = () => () => {};

export function AvisosDelChat() {
  const { status, detail, activar } = usePushOptIn();
  // En el servidor y en el primer pintado se da por descartada: la franja
  // aparece (con fundido) cuando ya se sabe, sin que el hilo salte al hidratar.
  const descartado = React.useSyncExternalStore(suscribirDescartado, snapshotDescartado, () => true);
  const iosSinInstalar = React.useSyncExternalStore(sinSuscripcion, leerIosSinInstalar, () => false);

  if (descartado) return null;

  let contenido: React.ReactNode = null;

  if (status === "unsupported" && iosSinInstalar && isVapidConfigured()) {
    contenido = (
      <p className={styles.avisosTexto}>
        Para recibir avisos, instala Nexo: toca <Share className={ICONO_EN_LINEA} aria-hidden />{" "}
        <b>Compartir</b> y elige <SquarePlus className={ICONO_EN_LINEA} aria-hidden />{" "}
        <b>Añadir a pantalla de inicio</b>.
      </p>
    );
  } else if (status === "denied") {
    contenido = (
      <p className={styles.avisosTexto}>
        Los avisos están bloqueados. Actívalos desde los ajustes del móvil.
      </p>
    );
  } else if (status === "idle" || status === "busy" || status === "error") {
    contenido = (
      <>
        <p className={styles.avisosTexto}>
          {status === "error"
            ? (detail ?? "No se pudieron activar los avisos.")
            : "Te avisamos cuando tu entrenador te escriba."}
        </p>
        <button
          type="button"
          onClick={() => void activar()}
          disabled={status === "busy"}
          aria-busy={status === "busy" || undefined}
          className={`pulsable ${styles.avisosActivar}`}
        >
          {status === "error" ? "Reintentar" : status === "busy" ? "Un momento…" : "Activar"}
        </button>
      </>
    );
  }

  if (!contenido) return null;

  return (
    <div role="region" aria-label="Avisos de mensajes" className={`aparecer vidrio-pastilla concentrica ${styles.avisos}`}>
      <Icon name="avisos" size={20} aria-hidden className={styles.avisosIcono} />
      {contenido}
      <button
        type="button"
        onClick={descartar}
        aria-label="Ahora no"
        className={`pulsable ${styles.avisosCerrar}`}
      >
        <Icon name="cerrar" size={18} aria-hidden />
      </button>
    </div>
  );
}
