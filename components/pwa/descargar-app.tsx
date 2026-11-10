"use client";

import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronRight, Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { Sheet, SheetAcciones, SheetTitulo } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  detectarPlataforma,
  estaInstalada,
  queHaceDescargar,
  type EstadoInstalacion,
  type Plataforma,
} from "@/lib/pwa/plataforma";

import styles from "./descargar-app.module.css";

/**
 * «DESCARGAR APP» — el ÚNICO botón de instalar la app (decisión del entrenador,
 * 25-oct: fuera la pantalla completa «Instala la app» que salía al entrar desde
 * el navegador). Va en dos sitios con la misma lógica:
 *  · `variante="enlace"`: un terciario de una línea al pie de «Hoy». Fue un
 *    botón de la rejilla de accesos (`"acceso"`), a media anchura y con el
 *    subtítulo cortado; la revisión del 28-oct lo dejó en enlace.
 *  · `variante="fila"`: la fila de `/ajustes`, junto a «Dónde entrenar» e «Integraciones».
 *
 * Qué hace un toque lo decide `queHaceDescargar` (`lib/pwa/plataforma.ts`):
 * con el aviso del navegador (`beforeinstallprompt`), abrirlo; en iPhone/iPad,
 * la hoja con Compartir → Añadir a pantalla de inicio; instalada, no sale.
 *
 * El aviso puede llegar antes de que monte nada: se escucha desde que se carga
 * este módulo y se guarda aquí. Todo vive fuera de React y se lee con
 * `useSyncExternalStore`. En el servidor no se sabe nada: el botón se pinta
 * igual (para que «Hoy» no salte al hidratar) y lo esconde el CSS si se abrió
 * como app instalada (`.soloEnNavegador`).
 */

/** El evento que Chromium dispara antes de ofrecer la instalación. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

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

async function abrirAviso() {
  const e = aviso;
  if (!e) return;
  try {
    await e.prompt();
    await e.userChoice;
  } catch {
    /* el navegador puede rechazarlo (ya usado, gesto perdido) */
  }
  // De un solo uso: si lo descarta, en Android quedan los pasos a mano.
  aviso = null;
  avisar();
}

export function DescargarApp({
  variante,
  className,
}: {
  variante: "enlace" | "fila";
  /** Con `"enlace"`: dónde lo coloca quien lo pone (márgenes). */
  className?: string;
}) {
  const estado = useSyncExternalStore(suscribir, leerEstado, () => "desconocido" as const);
  const plataforma = useSyncExternalStore(suscribir, leerPlataforma, () => null);
  const puedeInstalar = useSyncExternalStore(suscribir, () => aviso !== null, () => false);
  const [hoja, setHoja] = useState(false);
  const cerrar = useCallback(() => setHoja(false), []);

  const que = queHaceDescargar({ estado, plataforma, puedeInstalar });
  if (estado !== "desconocido" && que === "nada") return null;

  const tocar = () => {
    if (que === "aviso") void abrirAviso();
    else if (que === "pasos-ios" || que === "pasos-android") setHoja(true);
  };

  return (
    <>
      {variante === "enlace" ? (
        <button
          type="button"
          onClick={tocar}
          className={buttonClassName({ variant: "tertiary", size: "sm", className: cn(className, styles.soloEnNavegador) })}
        >
          Descargar app
        </button>
      ) : (
        <button
          type="button"
          onClick={tocar}
          className={cn(
            styles.soloEnNavegador,
            // Fila de la lista agrupada de Ajustes: sin borde propio (lo pone la
            // lista) y con las mismas medidas que `FilaDeAjustes`.
            "flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]",
          )}
        >
          <span className="shrink-0 text-[color:var(--color-fg-subtle)]">
            <Download className="size-[18px]" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">Descargar app</span>
            <span className="text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">A pantalla completa y con avisos de entrenos y mensajes</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
        </button>
      )}

      <Sheet open={hoja} onClose={cerrar} label="Descargar app">
        <SheetTitulo className="mb-4">Descargar app</SheetTitulo>
        {que === "pasos-android" ? <PasosAndroid /> : <PasosIos />}
        <SheetAcciones>
          <Button type="button" variant="brand" size="lg" onClick={cerrar}>
            Listo
          </Button>
        </SheetAcciones>
      </Sheet>
    </>
  );
}

/* ── Los pasos ──────────────────────────────────────────────────────────── */
/*
 * Dos frases con el icono REAL que va a ver (el de Compartir, el de «Añadir a
 * pantalla de inicio», los tres puntos del menú), en línea con el texto. Hasta
 * el 28-oct cada paso llevaba una maqueta de navegador con barras grises y
 * números naranjas: una imitación de Safari que no era Safari y que costaba
 * más leer que la propia frase.
 */

export const ICONO_EN_LINEA = "mx-0.5 inline size-[18px] -translate-y-px align-text-bottom text-[color:var(--color-fg)]";

function PasosIos() {
  return (
    <ol className="flex flex-col gap-4">
      <Paso n={1}>
        Toca <Share className={ICONO_EN_LINEA} aria-hidden /> <b>Compartir</b> en la barra de Safari
      </Paso>
      <Paso n={2}>
        Elige <SquarePlus className={ICONO_EN_LINEA} aria-hidden /> <b>Añadir a pantalla de inicio</b>
      </Paso>
    </ol>
  );
}

function PasosAndroid() {
  return (
    <ol className="flex flex-col gap-4">
      <Paso n={1}>
        Toca el menú <EllipsisVertical className={ICONO_EN_LINEA} aria-hidden /> del navegador
      </Paso>
      <Paso n={2}>
        Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>
      </Paso>
    </ol>
  );
}

/** Un paso: el número en su moneda de oro (Amanecer, 2-nov) y la frase. */
function Paso({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-base leading-normal text-[color:var(--color-fg-muted)] [&_b]:font-semibold [&_b]:text-[color:var(--color-fg)]">
      <span className="boton-oro flex size-7 shrink-0 items-center justify-center rounded-full text-[length:var(--fs-4)] shadow-none">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}
