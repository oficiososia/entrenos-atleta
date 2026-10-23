"use client";

import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import { Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { detectarPlataforma, estaInstalada, type Plataforma } from "@/lib/pwa/plataforma";

/**
 * INSTALAR LA APP — lo común a la puerta de instalar
 * (`./puerta-de-instalar.tsx`, lo primero al abrir la app en el navegador) y a
 * la tarjeta de `/ajustes` (`./install-card.tsx`). UN sitio para: si está
 * instalada, en qué plataforma, el aviso de Chrome/Edge (`beforeinstallprompt`)
 * y los pasos a mano.
 *
 * - El botón «Instalar» solo existe si el navegador entrega el evento
 *   (Chrome/Edge en Android y escritorio). Safari en iPhone/iPad no lo tiene:
 *   allí, los pasos (Compartir → Añadir a pantalla de inicio).
 * - El evento puede llegar antes de que monte ningún componente: se escucha
 *   desde que se carga este módulo y se guarda aquí.
 * - Todo vive fuera de React y se lee con `useSyncExternalStore`; en el
 *   servidor el estado es `desconocido`.
 */

/** El evento que Chromium dispara antes de ofrecer la instalación. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type EstadoInstalacion = "desconocido" | "instalada" | "recien-instalada" | "sin-instalar";

const STANDALONE = "(display-mode: standalone)";

let aviso: BeforeInstallPromptEvent | null = null;
let recienInstalada = false;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    // Sin preventDefault Chrome pinta su mini barra; lo lanzamos desde NUESTRO botón.
    e.preventDefault();
    aviso = e as BeforeInstallPromptEvent;
    avisar();
  });
  window.addEventListener("appinstalled", () => {
    // La pestaña que instaló SIGUE en el navegador: hay que recordarlo aparte.
    recienInstalada = true;
    aviso = null;
    avisar();
  });
}

function suscribir(f: () => void) {
  oyentes.add(f);
  const mql = window.matchMedia?.(STANDALONE);
  mql?.addEventListener("change", f);
  return () => {
    oyentes.delete(f);
    mql?.removeEventListener("change", f);
  };
}

function leerEstado(): EstadoInstalacion {
  const instalada = estaInstalada({
    standalone: window.matchMedia?.(STANDALONE).matches ?? false,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
  if (instalada) return "instalada";
  return recienInstalada ? "recien-instalada" : "sin-instalar";
}

const leerPlataforma = (): Plataforma => detectarPlataforma(navigator.userAgent, navigator.maxTouchPoints);

export function useInstalacion() {
  const estado = useSyncExternalStore(suscribir, leerEstado, () => "desconocido" as const);
  const plataforma = useSyncExternalStore(suscribir, leerPlataforma, () => null);
  const puedeInstalar = useSyncExternalStore(suscribir, () => aviso !== null, () => false);

  const instalar = useCallback(async () => {
    const e = aviso;
    if (!e) return;
    try {
      await e.prompt();
      await e.userChoice;
    } catch {
      /* el navegador puede rechazarlo (ya usado, gesto perdido): quedan los pasos */
    }
    // De un solo uso.
    aviso = null;
    avisar();
  }, []);

  return { estado, plataforma, puedeInstalar, instalar };
}

/** El botón (si el navegador deja) o los pasos a mano de la plataforma. */
export function FormaDeInstalar({
  plataforma,
  puedeInstalar,
  instalar,
  grande = false,
}: {
  plataforma: Plataforma | null;
  puedeInstalar: boolean;
  instalar: () => void;
  grande?: boolean;
}) {
  if (puedeInstalar) {
    return (
      <Button variant="brand" size="lg" onClick={instalar} className={grande ? "h-14 w-full text-lg" : undefined}>
        <Download className="size-5" aria-hidden />
        Instalar
      </Button>
    );
  }
  if (plataforma === "ios") {
    return (
      <Pasos
        pasos={[
          <>
            Toca <Icono><Share className="size-4" aria-hidden /></Icono> <b className="font-medium text-[color:var(--color-fg)]">Compartir</b>
          </>,
          <>
            <Icono><SquarePlus className="size-4" aria-hidden /></Icono>{" "}
            <b className="font-medium text-[color:var(--color-fg)]">Añadir a pantalla de inicio</b>
          </>,
        ]}
      />
    );
  }
  if (plataforma === "android") {
    return (
      <Pasos
        pasos={[
          <>
            Toca <Icono><EllipsisVertical className="size-4" aria-hidden /></Icono> en el navegador
          </>,
          <>
            <b className="font-medium text-[color:var(--color-fg)]">Instalar aplicación</b> o{" "}
            <b className="font-medium text-[color:var(--color-fg)]">Añadir a pantalla de inicio</b>
          </>,
        ]}
      />
    );
  }
  if (plataforma === "escritorio") {
    return <p className="text-sm text-[color:var(--color-fg-muted)]">Instálala desde el menú del navegador.</p>;
  }
  return null;
}

function Icono({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex size-7 items-center justify-center rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] align-middle text-[color:var(--color-brand)]">
      {children}
    </span>
  );
}

function Pasos({ pasos }: { pasos: ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {pasos.map((paso, i) => (
        <li key={i} className="flex items-center gap-3 text-base text-[color:var(--color-fg-muted)]">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-brand-soft)] text-sm font-semibold text-[color:var(--color-brand)]">
            {i + 1}
          </span>
          <span>{paso}</span>
        </li>
      ))}
    </ol>
  );
}
