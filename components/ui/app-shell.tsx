"use client";

import { Fragment, useContext, type ReactNode } from "react";
import { Check, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { ToastContext } from "./toast";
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

/** Lo que el shell entrega a `renderTab` para que pinte la pestaña. */
export interface ShellTabRender {
  tab: ShellTab;
  active: boolean;
  /** Clases del CSS module del shell — el que envuelve no las conoce. */
  className: string;
  /** Icono + etiqueta, ya montados. */
  children: ReactNode;
}

interface AppShellProps {
  tabs: ShellTab[];
  activeTab: string;
  /** Solo se usa en el camino `<button>`, es decir cuando NO hay `renderTab`. */
  onTabChange?: (id: string) => void;
  /**
   * Envuelve cada pestaña. Sin él, el shell pinta un `<button>` que llama a
   * `onTabChange` — lo que necesita un banco de pruebas sin rutas.
   *
   * La app real pasa aquí un `<Link>`. No es cosmético: con `<button>` la
   * navegación NO existe hasta que hidrata y Next no puede precargar nada,
   * así que cada toque en una pestaña se comía un viaje completo al servidor
   * (medido: 219-443 ms en 3G antes de que cambiara un solo píxel). Con
   * `<Link>` el destino se precarga solo y el toque pinta al instante.
   */
  renderTab?: (render: ShellTabRender) => ReactNode;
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
  renderTab,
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
          const className = cn(styles.tab, on && styles.tabOn);
          const content = (
            <>
              <Icon className={styles.tabIcon} aria-hidden strokeWidth={2} />
              <span>{t.label}</span>
            </>
          );

          if (renderTab) {
            return (
              <Fragment key={t.id}>
                {renderTab({ tab: t, active: on, className, children: content })}
              </Fragment>
            );
          }

          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange?.(t.id)}
              aria-current={on ? "page" : undefined}
              className={className}
            >
              {content}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────  Toast */

/**
 * El estado del toast se mudó a `./toast` — un módulo SIN hoja de estilo.
 * Aquí solo se PINTA (arriba, dentro del shell). Se reexporta para no romper a
 * quien lo importaba desde este fichero, pero lo correcto es tirar de
 * `@/components/ui/toast`: importarlo desde aquí arrastra `shell.module.css`
 * al trozo de CSS de quien lo use. Ver el comentario de `./toast`.
 */
export { ToastProvider, useToast, type ToastApi } from "./toast";
