"use client";

import { Fragment, useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from "react";

import {
  TRAZO_ICONO,
  TRAZO_ICONO_ACTIVO,
  type ComponenteIcono,
} from "@/components/ui/icon";

import { cn } from "@/lib/utils";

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
 * es el marco de referencia para lo que se apila encima (`Sheet`), que se
 * posiciona respecto a ÉL y no respecto al viewport. Gracias a eso el banco de
 * pruebas puede meterlo en un marco de 402×874 y ver las hojas donde se verán
 * en el móvil. Los avisos no van aquí: son los de sonner (`<Avisos>`,
 * `components/ui/avisos.tsx`), montados una vez en el layout raíz.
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
  /** La pestaña principal: botón redondo que sobresale de la barra (`.tabCentral`). */
  central?: boolean;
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
  /** `null`: la ruta no tiene pestaña y no se resalta ninguna. */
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
  /** La barra de pestañas, para quien le ponga un gesto (`usar-lupa-de-pestanas.ts`). */
  refPestanas?: Ref<HTMLElement>;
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

/**
 * Lo que NO se desliza con la pantalla en una transición de vista
 * (`components/layout/transiciones.tsx`): con nombre propio, `app/globals.css`
 * los deja quietos y por encima («ANCLADOS»). Sin ellos, el contenido que se
 * aparta —que no recorta el `overflow` del área de scroll— pasaría por encima
 * de la barra de pestañas y de la franja de la barra de estado.
 */
const ANCLA_PESTANAS: CSSProperties = { viewTransitionName: "barra-pestanas" };
const ANCLA_LATERAL: CSSProperties = { viewTransitionName: "barra-lateral" };
const ANCLA_ARRIBA: CSSProperties = { viewTransitionName: "franja-superior" };

/** El destino de «Saltar al contenido»: el primer titular del `<main>`, enfocable sin entrar en el orden del tabulador. */
function saltarAlContenido(e: MouseEvent<HTMLAnchorElement>) {
  const main = document.getElementById("contenido");
  const destino = main?.querySelector<HTMLElement>("h1, h2") ?? (main?.firstElementChild as HTMLElement | null);
  if (!destino) return;
  e.preventDefault();
  if (!destino.hasAttribute("tabindex")) destino.setAttribute("tabindex", "-1");
  destino.focus();
  destino.scrollIntoView({ block: "start" });
}

export function AppShell({
  tabs,
  activeTab,
  onTabChange,
  renderTab,
  refPestanas,
  header,
  children,
  overlay,
  sidebar,
  className,
}: AppShellProps) {
  // La pestaña que ACABA de elegirse hace su pequeño salto (`.tabSalta`) una
  // vez. Se guarda la anterior y se compara al pintar (el patrón de React para
  // «ajustar el estado cuando cambia una prop»): así la de la primera carga no
  // salta, y un re-render con la misma pestaña no lo repite.
  const [pestanaAnterior, setPestanaAnterior] = useState(activeTab);
  const [recienElegida, setRecienElegida] = useState<string | null>(null);
  if (activeTab !== pestanaAnterior) {
    setPestanaAnterior(activeTab);
    setRecienElegida(activeTab);
  }

  return (
    <div className={cn(styles.shell, className)} data-capa-de-hojas>
      {/* «Saltar al contenido» (QA 9-nov, teclado): la PRIMERA parada del
          tabulador, invisible hasta que recibe el foco. Lleva al `<main>`; como
          este es `display: contents` (no admite foco), enfoca su primer titular
          o, si no hay, su primer hijo. */}
      <a href="#contenido" className={styles.saltar} onClick={saltarAlContenido}>
        Saltar al contenido
      </a>
      {/* Primera en el DOM porque a partir de 1024px es la primera columna de
          la fila, y porque en un lector de pantalla la navegación del sitio se
          anuncia antes que el contenido de la página. Por debajo de 1024px el
          hueco está apagado y no existe para nadie. */}
      {sidebar ? (
        <div className={styles.sidebarSlot} style={ANCLA_LATERAL}>
          {sidebar}
        </div>
      ) : null}

      <div className={styles.scroll}>
        {/* La PRIMERA fila de la rejilla de `.scroll` tiene que existir siempre:
            sin ella el contenido caería en la fila `auto` y volvería el
            desborde de `/coach` (ver `.scroll`). Sin cabecera, esa fila es la
            franja de la zona segura de arriba, que en un iPhone con la PWA
            instalada mide lo que la barra de estado y en el resto, 0px. */}
        {header ? (
          <header className={styles.header} style={ANCLA_ARRIBA}>
            <div className={styles.headerRow}>{header}</div>
          </header>
        ) : (
          <div className={styles.topInset} style={ANCLA_ARRIBA} aria-hidden />
        )}
        {/* La región principal (axe, QA 8-nov N-15: faltaba `<main>` en todas las
            pantallas). `display: contents`: no es una caja nueva de la rejilla de
            `.scroll`, así que el reparto de filas no cambia. */}
        <main id="contenido" className="contents">
          {children}
        </main>
      </div>

      {overlay}

      {/* Barra de pestañas de Nexo (`docs/marca/HANDOFF.md`): icono 24 +
          etiqueta 11 px; la activa en tinta, peso 600 y trazo 2; las demás en
          fg-subtle, 500 y 1.75. Sin pastillas, sin color y sin la rayita de
          arriba que marcaba la activa hasta el 28-oct (no está en el handoff).
          La `central` (Hoy, Amanecer 2-nov-2026) es la excepción: su icono va
          dentro de un botón redondo de 64 px que sobresale por arriba, con la
          etiqueta debajo, a la altura de las demás. */}
      <nav ref={refPestanas} className={styles.tabs} style={ANCLA_PESTANAS} aria-label="Navegación principal">
        {tabs.map((t) => {
          const IconoTab = t.icon;
          const on = t.id === activeTab;
          // La central no salta al elegirla: su señal es el aro (`.tabBoton::after`).
          const className = cn(
            styles.tab,
            t.central && styles.tabCentral,
            on && styles.tabOn,
            on && !t.central && t.id === recienElegida && styles.tabSalta,
          );
          const content = t.central ? (
            <>
              {/* Estilo iPhone (20-dic-2026): el icono de la pestaña, en blanco
                  dentro del círculo de la marca (antes, la N de Nexo; con otro
                  kit su símbolo es un PNG de color que no se lee ahí). */}
              <span className={styles.tabBoton} aria-hidden>
                <IconoTab
                  className={styles.tabBotonIcono}
                  aria-hidden
                  strokeWidth={on ? TRAZO_ICONO_ACTIVO : TRAZO_ICONO}
                />
              </span>
              <span>{t.label}</span>
            </>
          ) : (
            <>
              {/* Activa a 2, inactiva al 1.75 de la marca: solo cambia el grosor. */}
              <IconoTab
                className={styles.tabIcon}
                aria-hidden
                strokeWidth={on ? TRAZO_ICONO_ACTIVO : TRAZO_ICONO}
              />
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
