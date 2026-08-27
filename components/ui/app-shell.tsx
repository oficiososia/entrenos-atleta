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
 * A partir de 1024px ese marco cambia de forma sin cambiar de componente: las
 * pestañas se apagan, entra una barra lateral por la izquierda con la
 * navegación entera (en escritorio no hay límite de cinco destinos) y la
 * cabecera pasa de llevar la marca a llevar el título de la página. Todo eso
 * lo decide el CSS en `shell.module.css`; aquí lo único que aparece es el prop
 * `sidebar`, que es un hueco opcional. No hay `useMediaQuery` en ninguna
 * parte, ni una rama en JS: el ancho lo sabe el navegador.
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
  /**
   * Barra lateral de ESCRITORIO. Solo se ve a partir de 1024px: por debajo su
   * hueco está en `display: none`, así que pasarla no cambia un píxel del
   * móvil ni añade nada al orden de tabulación.
   *
   * Es opcional por el mismo motivo por el que la navegación entra como
   * estado y no leyendo la URL: el shell tiene que seguir sirviendo a un banco
   * de pruebas sin rutas, donde no hay ninguna barra lateral que montar. Sin
   * ella, el shell se comporta exactamente como antes de este rediseño.
   *
   * El shell pone el HUECO y su borde; el contenido —marca, grupos de
   * navegación, Ajustes al pie— lo pone quien lo monta, porque eso sí sabe de
   * rutas. Ver `components/layout/desktop-sidebar.tsx`.
   */
  sidebar?: ReactNode;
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
  sidebar,
  className,
}: AppShellProps) {
  // El toast se pinta AQUÍ dentro, no donde vive su estado: solo así queda
  // anclado al shell (y encima de la barra de pestañas) en vez de al viewport.
  const toast = useContext(ToastContext);

  return (
    <div className={cn(styles.shell, className)}>
      {/* Primera en el DOM porque a partir de 1024px es la primera columna de
          la fila, y porque en un lector de pantalla la navegación del sitio se
          anuncia antes que el contenido de la página. Por debajo de 1024px el
          hueco está apagado y no existe para nadie. */}
      {sidebar ? <div className={styles.sidebarSlot}>{sidebar}</div> : null}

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
