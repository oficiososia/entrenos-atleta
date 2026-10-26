"use client";

/**
 * AppShellWrapper — une el AppShell de diseño con la navegación real de Next.js.
 *
 * El AppShell (components/ui/app-shell.tsx) fue construido agnóstico a las
 * rutas: recibe `activeTab` como estado, para que un banco de pruebas pueda
 * usarlo sin router. Aquí lo conectamos con `usePathname()` y, vía `renderTab`,
 * con `<Link>`: cada pestaña es un enlace de verdad, así que navega sin
 * recargar, funciona antes de que hidrate y Next precarga el destino.
 *
 * El layout (app/(app)/layout.tsx) es un Server Component: pasa `fullName` e
 * `initials` desde el servidor; este wrapper los recibe y los pinta en la
 * pestaña del perfil (y en la barra lateral) sin hacer ninguna petición adicional desde el cliente.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * SIN CABECERA (25-oct)
 * ─────────────────────────────────────────────────────────────────────────
 * Hasta el 25-oct el móvil tenía una barra superior con «Entrenos» y el
 * avatar, que era la única puerta a Ajustes. Se quitó entera: el avatar es
 * ahora la quinta pestaña («Perfil», en el hueco que dejó Objetivos) y desde
 * el perfil se llega a Objetivos, Disponibilidad, Integraciones y Ajustes. La
 * marca ya la sabe quien ha abierto la app. A partir de 1024px no cambia nada:
 * la marca y la cuenta viven en la barra lateral, como antes.
 *
 * El shell, sin `header`, deja solo la franja de la zona segura de arriba
 * (`.topInset` en `shell.module.css`), para que en la PWA instalada nada se
 * pinte debajo de la barra de estado.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

import { AppShell } from "@/components/ui/app-shell";
import { ToastProvider } from "@/components/ui/toast";
import { Tutorial } from "@/components/bienvenida/tutorial";
import { TUTORIAL_ACTIVO } from "@/components/bienvenida/tutorial-estado";
import { DesktopSidebar } from "./desktop-sidebar";
import {
  NAV_CUENTA,
  NAV_PERFIL,
  NAV_PESTANAS,
  esRutaActiva,
  SHELL_TABS,
  type ShellTabId,
} from "./nav-config";

interface AppShellWrapperProps {
  children: React.ReactNode;
  fullName: string;
  initials: string;
}

/**
 * Destino de cada pestaña, sacado de `NAV_PRINCIPAL` en vez de escrito otra
 * vez aquí. Antes era una constante a mano (`TAB_HREF`), que es exactamente el
 * tipo de duplicado que dejó la app con dos listas de navegación que no
 * coincidían. Fuera del componente: se calcula una vez al cargar el módulo.
 */
const TAB_HREF: Record<string, string> = Object.fromEntries(
  NAV_PESTANAS.map((item) => [item.id, item.href]),
);

/**
 * Rutas que cuelgan de la pestaña del perfil en el móvil: lo que se abre
 * DESDE el perfil (Objetivos, Ajustes y sus subrutas, Integraciones). Sale de
 * `NAV_CUENTA` más Integraciones, que no tiene entrada en la barra lateral.
 */
const RUTAS_DEL_PERFIL: string[] = [
  ...NAV_CUENTA.map((item) => item.href),
  "/integraciones",
];

/**
 * Determina qué pestaña está activa según la ruta actual.
 *
 * La regla base la pone `esRutaActiva` («/» exacta, el resto por prefijo).
 * Encima va una capa que solo existe en MÓVIL: las rutas que no tienen pestaña
 * propia porque no caben cinco más. `/zonas` y `/actividades` se cuelgan de
 * Analítica, que es su punto de entrada natural; `/objetivos`, `/ajustes` (y
 * `/ajustes/disponibilidad`) e `/integraciones`, del Perfil, que es desde
 * donde se abren. En escritorio esto no hace
 * falta y no se usa — allí cada una tiene su propia entrada en la barra
 * lateral, y por eso el resalte de la lateral lo calcula `esRutaActiva`
 * directamente y no esta función.
 */
function activeTabFromPath(pathname: string): ShellTabId | null {
  const directa = NAV_PESTANAS.find((item) =>
    esRutaActiva(item.href, pathname),
  );
  if (directa) return directa.id;

  if (esRutaActiva("/zonas", pathname) || esRutaActiva("/actividades", pathname)) {
    return "analitica";
  }
  if (RUTAS_DEL_PERFIL.some((href) => esRutaActiva(href, pathname))) {
    return NAV_PERFIL.id;
  }
  // /donde-entrenar, /objetivos… no tienen pestaña: no se resalta ninguna (antes
  // se quedaba «Hoy» encendida y parecía que estabas allí).
  return null;
}

export function AppShellWrapper({
  children,
  fullName,
  initials,
}: AppShellWrapperProps) {
  const pathname = usePathname();
  const activeTab = activeTabFromPath(pathname);

  // La pestaña del perfil lleva el avatar (las iniciales) en vez del icono.
  const tabs = SHELL_TABS.map((tab) =>
    tab.id === NAV_PERFIL.id ? { ...tab, avatar: initials } : tab,
  );

  return (
    // h-dvh asegura que el shell llene el viewport en móvil incluso cuando el
    // browser chrome (barra URL de Safari) aparece/desaparece; overflow-hidden
    // evita que el scroll del body compita con el scroll interno del shell.
    //
    // En escritorio hace exactamente el mismo trabajo y por eso no se toca: es
    // lo que mantiene la barra lateral fija a toda la altura sin recurrir a
    // `position: fixed`, y con ello la propiedad de la que cuelga todo el
    // sistema de capas — que se anclan al SHELL y no al viewport.
    <div className="h-dvh overflow-hidden">
      <ToastProvider>
        <AppShell
          tabs={tabs}
          activeTab={activeTab}
          // Sin `renderTab` el shell pinta `<button>`; aquí lo sustituimos por
          // `<Link>`. Ver el comentario de `renderTab` en app-shell.tsx: es lo
          // que le devuelve a Next la precarga de la ruta destino.
          renderTab={({ tab, active, className, children }) => (
            <Link
              href={TAB_HREF[tab.id]}
              className={className}
              aria-current={active ? "page" : undefined}
            >
              {children}
            </Link>
          )}
          sidebar={<DesktopSidebar fullName={fullName} initials={initials} />}
        >
          {children}
        </AppShell>
        {/* La bienvenida de la primera vez (y «Ver el tutorial» de Ajustes).
            Aquí, en el shell de (app), para que no exista en el alta, la
            contraseña ni el acceso. Es un <dialog> modal: va a la capa
            superior del navegador, da igual dónde se monte. */}
        {TUTORIAL_ACTIVO ? <Tutorial /> : null}
      </ToastProvider>
    </div>
  );
}
