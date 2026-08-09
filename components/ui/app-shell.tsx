"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import styles from "./shell.module.css";

/**
 * AppShell — el marco de la app del atleta: cabecera pegada arriba, área de
 * scroll en medio y barra de 5 pestañas abajo.
 *
 * Es un CONTENEDOR, no una pantalla: no sabe nada de entrenos. Lo que aporta
 * es el marco de referencia para lo que se apila encima (`PushScreen`,
 * `Sheet`, `Toast`), que se posiciona respecto a ÉL y no respecto al viewport.
 * Gracias a eso el banco de pruebas puede meterlo en un marco de 402×874 y ver
 * las hojas y los toasts donde se verán en el móvil.
 *
 * La navegación se pasa como estado (`activeTab` + `onTabChange`) en vez de
 * leer la URL: el shell tiene que servir tanto al banco de pruebas —donde no
 * hay rutas— como a la app real, donde las pestañas SÍ serán `<Link>`. Cuando
 * se promueva, `renderTab` permite envolver cada pestaña en un Link sin tocar
 * el shell.
 */

export interface ShellTab {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface AppShellProps {
  tabs: ShellTab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  /** Contenido de la cabecera pegada. Si falta, no se pinta cabecera. */
  header?: ReactNode;
  children: ReactNode;
  /** Pantallas apiladas / hojas / cualquier capa por encima del scroll. */
  overlay?: ReactNode;
  className?: string;
}

export function AppShell({
  tabs,
  activeTab,
  onTabChange,
  header,
  children,
  overlay,
  className,
}: AppShellProps) {
  // El toast se pinta AQUÍ dentro, no donde vive su estado: solo así queda
  // anclado al shell (y encima de la barra de pestañas) en vez de al viewport.
  const toast = useContext(ToastContext);

  return (
    <div className={cn(styles.shell, className)}>
      <div className={styles.scroll}>
        {header ? (
          <header className={styles.header}>
            <div className={styles.headerRow}>{header}</div>
          </header>
        ) : null}
        {children}
      </div>

      {overlay}

      {toast?.message ? (
        <div className={styles.toast} role="status" aria-live="polite">
          <Check className="size-4 shrink-0" aria-hidden strokeWidth={2.5} />
          {toast.message}
        </div>
      ) : null}

      <nav className={styles.tabs} aria-label="Navegación principal">
        {tabs.map((t) => {
          const Icon = t.icon;
          const on = t.id === activeTab;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              aria-current={on ? "page" : undefined}
              className={cn(styles.tab, on && styles.tabOn)}
            >
              <Icon className={styles.tabIcon} aria-hidden strokeWidth={2} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────  Toast */

interface ToastApi {
  message: string | null;
  show: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/**
 * Toast del shell. NO usa `sonner` a propósito: el Toaster de sonner se ancla
 * al viewport (`position: fixed`), así que dentro del marco de 402px del banco
 * de pruebas el aviso se escaparía a la esquina de la ventana. Este vive en el
 * contexto y lo PINTA el `AppShell`, así que aparece justo encima de la barra
 * de pestañas, que es donde el prototipo lo pone.
 *
 * Va por FUERA del shell (`<ToastProvider><AppShell/></ToastProvider>`) para
 * que cualquier pantalla apilada pueda avisar sin volver a montarlo.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((msg: string) => {
    setMessage(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 2200);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const api = useMemo(() => ({ message, show }), [message, show]);

  return <ToastContext.Provider value={api}>{children}</ToastContext.Provider>;
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast() fuera de <ToastProvider>");
  return ctx;
}
