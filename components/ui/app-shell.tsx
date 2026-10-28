"use client";

import { Fragment, useContext, type CSSProperties, type ReactNode } from "react";

import {
  Icon,
  TRAZO_ICONO,
  TRAZO_ICONO_ACTIVO,
  type ComponenteIcono,
} from "@/components/ui/icon";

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
 * es el marco de referencia para lo que se apila encima (`Sheet`,
 * `Toast`), que se posiciona respecto a ÉL y no respecto al viewport.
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
  icon: ComponenteIcono;
  /**
   * Texto de AVATAR (las iniciales) que sustituye al icono: la pestaña del
   * perfil se pinta con la cara del atleta y no con un dibujo genérico. Vacío
   * o ausente → se pinta `icon`.
   */
  avatar?: string;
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
  /** `null`: la ruta no tiene pestaña (Ajustes, Perfil…) y no se resalta ninguna. */
  activeTab: string | null;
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
  /**
   * Contenido de la cabecera pegada. Si falta, no se pinta cabecera: en su
   * lugar va solo el relleno de la zona segura de arriba (ver `.topInset`).
   */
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
  const activeIndex = tabs.findIndex((t) => t.id === activeTab);

  return (
    <div className={cn(styles.shell, className)}>
      {/* Primera en el DOM porque a partir de 1024px es la primera columna de
          la fila, y porque en un lector de pantalla la navegación del sitio se
          anuncia antes que el contenido de la página. Por debajo de 1024px el
          hueco está apagado y no existe para nadie. */}
      {sidebar ? <div className={styles.sidebarSlot}>{sidebar}</div> : null}

      <div className={styles.scroll}>
        {/* La PRIMERA fila de la rejilla de `.scroll` tiene que existir siempre:
            sin ella el contenido caería en la fila `auto` y volvería el
            desborde de `/coach` (ver `.scroll`). Sin cabecera, esa fila es la
            franja de la zona segura de arriba, que en un iPhone con la PWA
            instalada mide lo que la barra de estado y en el resto, 0px. */}
        {header ? (
          <header className={styles.header}>
            <div className={styles.headerRow}>{header}</div>
          </header>
        ) : (
          <div className={styles.topInset} aria-hidden />
        )}
        {children}
      </div>

      {overlay}

      {toast?.message ? (
        <div className={styles.toast} role="status" aria-live="polite">
          <Icon name="hecho" className="size-4 shrink-0" aria-hidden strokeWidth={2.5} />
          {toast.message}
        </div>
      ) : null}

      <nav
        className={styles.tabs}
        aria-label="Navegación principal"
        style={
          {
            "--tabs-n": tabs.length,
            "--tab-i": Math.max(activeIndex, 0),
          } as CSSProperties
        }
      >
        {/* El filete de la pestaña activa es UNO SOLO que se desliza de una a
            otra (`transform`, nada de `left`), en vez de un `::before` por
            pestaña que aparece y desaparece. Con `prefers-reduced-motion` salta
            sin animarse. Sin pestaña activa (Zonas en escritorio, etc.) se
            apaga. */}
        <span
          className={cn(styles.tabIndicator, activeIndex < 0 && styles.tabIndicatorOff)}
          aria-hidden
        />
        {tabs.map((t) => {
          const IconoTab = t.icon;
          const on = t.id === activeTab;
          const className = cn(styles.tab, on && styles.tabOn);
          const content = (
            <>
              {t.avatar ? (
                <span className={styles.tabAvatar} aria-hidden>
                  {t.avatar}
                </span>
              ) : (
                // Activa a 2, inactiva al 1.75 de la marca: solo cambia el grosor.
                <IconoTab
                  className={styles.tabIcon}
                  aria-hidden
                  strokeWidth={on ? TRAZO_ICONO_ACTIVO : TRAZO_ICONO}
                />
              )}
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
