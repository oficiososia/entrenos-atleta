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
 * cabecera del shell sin hacer ninguna petición adicional desde el cliente.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * LO QUE CAMBIA A PARTIR DE 1024px, Y CÓMO
 * ─────────────────────────────────────────────────────────────────────────
 * La cabecera pegada desaparece. La marca se muda a la barra lateral —donde
 * solo hace falta una vez— y el avatar se muda con ella, a su pie. Como no
 * queda nada más dentro, la franja se apaga entera en `shell.module.css`.
 *
 * Hubo un intermedio que duró un día: la cabecera se quedaba y pasaba a ser
 * cabecera de PÁGINA, con el título de la ruta. Se quitó el 27-ago porque ese
 * título salía DOS VECES en seis pantallas —aquí y como `<h1>` de la propia
 * página— y porque en `/perfil`, que no está en la navegación, dejaba una
 * franja de 72px vacía. El título lo lleva la página, en los tres anchos; el
 * de aquí nacía en `lg:` y en el teléfono no existía. Ver el §2 bis del
 * contrato y el comentario de `.header` en `shell.module.css`.
 *
 * Los dos cambios que quedan se hacen con `lg:hidden` y NADA MÁS. No hay
 * `useMediaQuery`, ni una rama en JS, ni dos cabeceras distintas: los trozos
 * están siempre en el DOM y es el navegador quien decide cuál se pinta. Con
 * una rama en JS, el HTML del servidor se renderizaría con la variante
 * equivocada y parpadearía al hidratar — y en la cabecera, que es lo primero
 * que se ve, ese parpadeo se nota entero.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";

import { AppShell } from "@/components/ui/app-shell";
import { ToastProvider } from "@/components/ui/toast";
import { DesktopSidebar } from "./desktop-sidebar";
import {
  NAV_PRINCIPAL,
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
  NAV_PRINCIPAL.map((item) => [item.id, item.href]),
);

/**
 * Determina qué pestaña está activa según la ruta actual.
 *
 * La regla base la pone `esRutaActiva` («/» exacta, el resto por prefijo).
 * Encima va una capa que solo existe en MÓVIL: las rutas que no tienen pestaña
 * propia porque no caben cinco más. `/zonas` y `/actividades` se cuelgan de
 * Analítica, que es su punto de entrada natural. En escritorio esto no hace
 * falta y no se usa — allí cada una tiene su propia entrada en la barra
 * lateral, y por eso el resalte de la lateral lo calcula `esRutaActiva`
 * directamente y no esta función.
 */
function activeTabFromPath(pathname: string): ShellTabId {
  const directa = NAV_PRINCIPAL.find((item) =>
    esRutaActiva(item.href, pathname),
  );
  if (directa) return directa.id;

  if (pathname.startsWith("/zonas") || pathname.startsWith("/actividades")) {
    return "analitica";
  }
  // /ajustes no tiene pestaña: no resaltamos ninguna.
  return "hoy";
}

export function AppShellWrapper({
  children,
  fullName,
  initials,
}: AppShellWrapperProps) {
  const pathname = usePathname();
  const activeTab = activeTabFromPath(pathname);

  /**
   * Cabecera del shell. Dos piezas, las dos del MISMO escalón: marca a la
   * izquierda y avatar a la derecha, y las dos solo por debajo de 1024px. De
   * ahí para arriba las dos viven en la barra lateral y la franja se apaga en
   * CSS, así que esta cabecera es, literalmente, la cabecera del móvil y nada
   * más. No hay una versión de escritorio de esta fila: ese fue el fallo.
   */
  const header = (
    <>
      {/* Marca. `lg:hidden` porque a partir de 1024px ya está arriba del todo
          en la barra lateral, y repetirla en cada pantalla gastaría la fila
          que debería decir dónde estás. */}
      <div className="flex items-center gap-2 lg:hidden">
        <span
          className="inline-flex size-7 items-center justify-center rounded-md text-white text-xs font-bold"
          style={{ background: "var(--color-brand-solid)" }}
          aria-hidden
        >
          EA
        </span>
        <span
          className="text-sm font-semibold tracking-tight"
          style={{ color: "var(--color-fg)" }}
        >
          Entrenos
        </span>
      </div>

      {/* Avatar → Ajustes. También `lg:hidden`: en escritorio la identidad vive
          al pie de la barra lateral, junto a Ajustes, y esta esquina queda
          libre para las acciones de cada pantalla. */}
      <Link
        href="/ajustes"
        aria-label={`Ajustes de ${fullName || "tu cuenta"}`}
        className="flex size-11 items-center justify-center rounded-full text-xs font-semibold transition-opacity hover:opacity-80 lg:hidden"
        style={{
          background: "var(--color-surface-2)",
          color: "var(--color-fg)",
          boxShadow: "0 0 0 1px var(--color-border)",
        }}
      >
        {initials ? (
          initials
        ) : (
          <User className="size-4" aria-hidden />
        )}
      </Link>
    </>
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
          tabs={SHELL_TABS}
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
          header={header}
          sidebar={<DesktopSidebar fullName={fullName} initials={initials} />}
        >
          {children}
        </AppShell>
      </ToastProvider>
    </div>
  );
}
