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
 * ─────────────────────────────────────────────────────────────────────────
 * SIN CABECERA (25-oct) Y SIN AVATAR (28-oct)
 * ─────────────────────────────────────────────────────────────────────────
 * Hasta el 25-oct el móvil tenía una barra superior con la marca y el avatar.
 * Se quitó entera y el avatar bajó a la quinta pestaña, «Perfil». El 28-oct,
 * con Nexo, Perfil y Ajustes se unieron en una sola pantalla («Ajustes») y la
 * pestaña pasó a llevar el icono de ajustes: el wrapper ya no necesita ni el
 * nombre ni las iniciales del atleta.
 *
 * El shell, sin `header`, deja solo la franja de la zona segura de arriba
 * (`.topInset` en `shell.module.css`), para que en la PWA instalada nada se
 * pinte debajo de la barra de estado.
 */

import type { EstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { AppShell } from "@/components/ui/app-shell";
import { Tutorial } from "@/components/bienvenida/tutorial";
import { TUTORIAL_ACTIVO } from "@/components/bienvenida/tutorial-estado";
import { DesktopSidebar } from "./desktop-sidebar";
import { RefrescarAlVolver } from "./refrescar-al-volver";
import { CAMBIAR_DE_PESTANA } from "./transiciones";
import { useLupaDePestanas } from "./usar-lupa-de-pestanas";
import {
  NAV_AJUSTES,
  NAV_PESTANAS,
  esEntradaActiva,
  esRutaActiva,
  SHELL_TABS,
  type ShellTabId,
} from "./nav-config";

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
 * Rutas que cuelgan de la pestaña de Ajustes en el móvil: lo que se abre DESDE
 * su lista (Disponibilidad va por prefijo de `/ajustes`).
 */
// `/rutas` (se abre desde Ajustes) y `/preparar-carrera` (desde Objetivos)
// desde el barrido de estilo del 21-dic: hasta entonces en el móvil no
// encendían ninguna pestaña y la barra parecía no saber dónde estabas.
const RUTAS_DE_AJUSTES: string[] = ["/zonas", "/objetivos", "/integraciones", "/donde-entrenar", "/rutas", "/preparar-carrera"];

/**
 * Determina qué pestaña está activa según la ruta actual.
 *
 * La regla base la pone `esRutaActiva` («/» exacta, el resto por prefijo).
 * Encima va una capa que solo existe en MÓVIL: las rutas que no tienen pestaña
 * propia porque no caben cinco más. `/actividades` se cuelga de Analítica,
 * que es su punto de entrada natural; `/zonas`, `/objetivos`,
 * `/integraciones` y `/donde-entrenar`, de Ajustes, que es desde donde se
 * abren (Zonas colgaba de Analítica hasta Amanecer, 2-nov-2026: su pantalla
 * vuelve con «‹ Ajustes» y la barra encendía otra pestaña). En escritorio esto no hace falta y no se usa — allí cada una tiene su
 * propia entrada en la barra lateral, y por eso el resalte de la lateral lo
 * calcula `esRutaActiva` directamente y no esta función.
 */
function activeTabFromPath(pathname: string): ShellTabId | null {
  // `esEntradaActiva` y no solo el href: «Grupo» se enciende también en `/coach`.
  const directa = NAV_PESTANAS.find((item) => esEntradaActiva(item, pathname));
  if (directa) return directa.id;

  if (esRutaActiva("/actividades", pathname)) {
    return "analitica";
  }
  // El tiempo se abre desde la tarjeta del tiempo de Hoy y la fuerza guiada
  // desde el entreno de Hoy (decisión del 21-dic): encienden Hoy.
  if (esRutaActiva("/tiempo", pathname) || esRutaActiva("/fuerza", pathname)) {
    return "hoy";
  }
  if (RUTAS_DE_AJUSTES.some((href) => esRutaActiva(href, pathname))) {
    return NAV_AJUSTES.id;
  }
  return null;
}

export function AppShellWrapper({
  children,
  fullName,
  resumenLateral,
  entrenadorLateral,
  sinLeerLateral,
  reloj,
}: {
  children: React.ReactNode;
  /** El interruptor del reloj automático, para los textos del tutorial. */
  reloj?: EstadoDelReloj;
  /** Nombre del atleta, para el pie de la barra lateral de escritorio. */
  fullName: string;
  /** Huecos de la barra lateral con datos (Server Components, `resumen-lateral.tsx`). */
  resumenLateral?: React.ReactNode;
  entrenadorLateral?: React.ReactNode;
  sinLeerLateral?: React.ReactNode;
}) {
  const pathname = usePathname();
  // LA PESTAÑA SE ENCIENDE AL TOCARLA (transiciones, 23-dic-2026), como en iOS,
  // y no cuando llega la ruta: con la red lenta pasaban 300–500 ms con la
  // pestaña de antes encendida y parecía que el toque no había entrado. Se
  // guarda cuál se tocó y DESDE qué ruta; en cuanto la ruta cambia, manda la
  // ruta otra vez (se deriva al pintar, sin efecto que la limpie).
  const [tocada, setTocada] = useState<{ tab: ShellTabId; desde: string } | null>(null);
  const activeTab = tocada && tocada.desde === pathname ? tocada.tab : activeTabFromPath(pathname);

  // Deslizando el dedo por la barra: se abre la pestaña sobre la que se suelta,
  // con la misma transición que un toque. Sin `click` de por medio, tampoco hay
  // toque háptico (`activar-pulsado.tsx` lo da en los clics).
  const router = useRouter();
  const barra = useLupaDePestanas((href) => {
    if (href === pathname) return;
    const tab = NAV_PESTANAS.find((item) => item.href === href);
    if (tab) setTocada({ tab: tab.id as ShellTabId, desde: pathname });
    router.push(href, { transitionTypes: CAMBIAR_DE_PESTANA });
  });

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
      <AppShell
        tabs={SHELL_TABS}
        activeTab={activeTab}
        refPestanas={barra}
        // Sin `renderTab` el shell pinta `<button>`; aquí lo sustituimos por
        // `<Link>`. Ver el comentario de `renderTab` en app-shell.tsx: es lo
        // que le devuelve a Next la precarga de la ruta destino.
        renderTab={({ tab, active, className, children }) => (
          <Link
            href={TAB_HREF[tab.id]}
            // Entre pestañas, solo un fundido (`transiciones.tsx`).
            transitionTypes={CAMBIAR_DE_PESTANA}
            onNavigate={() => setTocada({ tab: tab.id as ShellTabId, desde: pathname })}
            className={className}
            aria-current={active ? "page" : undefined}
          >
            {children}
          </Link>
        )}
        sidebar={
          <DesktopSidebar
            fullName={fullName}
            resumen={resumenLateral}
            entrenador={entrenadorLateral}
            sinLeer={sinLeerLateral}
          />
        }
      >
        {children}
      </AppShell>
      {/* La bienvenida de la primera vez (y «Ver el tutorial» de Ajustes).
          Aquí, en el shell de (app), para que no exista en el alta, la
          contraseña ni el acceso. Es un <dialog> modal: va a la capa
          superior del navegador, da igual dónde se monte. */}
      {TUTORIAL_ACTIVO ? <Tutorial reloj={reloj} /> : null}
      {/* Al volver a la app, datos frescos (como mucho uno por pantalla cada 5 min). */}
      <RefrescarAlVolver />
    </div>
  );
}
