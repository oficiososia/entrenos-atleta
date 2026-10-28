"use client";

import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronRight, Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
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
 *  · `variante="acceso"`: un botón de la rejilla de accesos de «Hoy»
 *    (`components/hoy/accesos.tsx`), con la clase que le pasa «Hoy». Hasta el
 *    28-oct era una línea suelta arriba (`"linea"`).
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
  contenido,
}: {
  variante: "acceso" | "fila";
  /** Con `"acceso"`: la clase del botón de acceso de quien lo coloca. */
  className?: string;
  /** Con `"acceso"`: lo de dentro del botón (icono y rótulo), en la forma de quien lo coloca. */
  contenido?: ReactNode;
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
      {variante === "acceso" ? (
        <button type="button" onClick={tocar} className={cn(className, styles.soloEnNavegador)}>
          {contenido ?? "Descargar app"}
        </button>
      ) : (
        <button
          type="button"
          onClick={tocar}
          className={cn(
            styles.soloEnNavegador,
            // Fila de la lista agrupada de Ajustes: sin borde propio (lo pone la
            // lista) y con las mismas medidas que `FilaDeAjustes`.
            "flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[color:var(--color-surface-2)]",
          )}
        >
          <span className="shrink-0 text-[color:var(--color-fg-subtle)]">
            <Download className="size-[18px]" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">Descargar app</span>
            <span className="text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">A pantalla completa y con avisos de entrenos</span>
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

/* ── Los pasos, con su dibujo ───────────────────────────────────────────── */

function PasosIos() {
  return (
    <ol className="flex flex-col gap-5">
      <Paso n={1} texto={<>Toca <b>Compartir</b></>}>
        {/* La barra de Safari, con Compartir resaltado. */}
        <div className={styles.dibujo} aria-hidden>
          <span className={styles.direccion}>{dominio()}</span>
          <div className={styles.barra}>
            <span className={styles.icono}>‹</span>
            <span className={styles.icono}>›</span>
            <Resalte n={1}>
              <Share className="size-5" />
            </Resalte>
            <span className={styles.icono}>□</span>
            <span className={styles.icono}>⧉</span>
          </div>
        </div>
      </Paso>
      <Paso n={2} texto={<b>Añadir a pantalla de inicio</b>}>
        {/* El menú de Compartir, con la opción resaltada. */}
        <div className={styles.dibujo} aria-hidden>
          <div className={styles.menu}>
            <Relleno />
            <Resalte n={2} ancho>
              <span className={styles.opcionTexto}>Añadir a pantalla de inicio</span>
              <SquarePlus className="size-5" />
            </Resalte>
            <Relleno />
          </div>
        </div>
      </Paso>
    </ol>
  );
}

function PasosAndroid() {
  return (
    <ol className="flex flex-col gap-5">
      <Paso n={1} texto={<>Toca el menú del navegador</>}>
        <div className={styles.dibujo} aria-hidden>
          <div className={styles.barra}>
            <span className={cn(styles.direccion, styles.direccionEnBarra)}>{dominio()}</span>
            <Resalte n={1}>
              <EllipsisVertical className="size-5" />
            </Resalte>
          </div>
        </div>
      </Paso>
      <Paso n={2} texto={<><b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b></>}>
        <div className={styles.dibujo} aria-hidden>
          <div className={styles.menu}>
            <Relleno />
            <Resalte n={2} ancho>
              <Download className="size-5" />
              <span className={styles.opcionTexto}>Instalar aplicación</span>
            </Resalte>
            <Relleno />
          </div>
        </div>
      </Paso>
    </ol>
  );
}

function Paso({ n, texto, children }: { n: number; texto: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-2">
      <span className="flex items-center gap-3 text-base text-[color:var(--color-fg-muted)] [&_b]:font-medium [&_b]:text-[color:var(--color-fg)]">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[color:var(--color-border)] text-sm font-semibold text-[color:var(--color-fg)]">
          {n}
        </span>
        <span>{texto}</span>
      </span>
      {children}
    </li>
  );
}

/** La dirección que ve en su barra (la hoja solo se abre en el cliente). */
const dominio = () => (typeof window === "undefined" ? "" : window.location.host);

/** Una opción del menú que no hay que tocar: barra, no letras. */
function Relleno() {
  return (
    <span className={styles.opcion}>
      <span className={styles.relleno} />
    </span>
  );
}

/** Lo que hay que tocar: recuadro y número, en el naranja del sistema (como el tutorial de Integraciones). */
function Resalte({ n, ancho = false, children }: { n: number; ancho?: boolean; children: ReactNode }) {
  return (
    <span className={cn(styles.resalte, ancho && styles.resalteAncho)}>
      {children}
      <span className={styles.insignia}>{n}</span>
    </span>
  );
}
