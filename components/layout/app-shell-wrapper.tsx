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
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";

import { AppShell, ToastProvider } from "@/components/ui/app-shell";
import { SHELL_TABS, type ShellTabId } from "./nav-config";

interface AppShellWrapperProps {
  children: React.ReactNode;
  fullName: string;
  initials: string;
}

/** Destino de cada pestaña. Fuera del componente: es una constante. */
const TAB_HREF: Record<ShellTabId, string> = {
  hoy: "/",
  calendario: "/calendario",
  analitica: "/analitica",
  objetivos: "/objetivos",
  coach: "/coach",
};

/**
 * Determina qué pestaña está activa según la ruta actual.
 * La regla es la misma que el BottomNav viejo: "/" es exacto, el resto
 * con startsWith para que /calendario/dia/[date] siga activo en Calendario.
 * La pestaña /coach también usa startsWith.
 */
function activeTabFromPath(pathname: string): ShellTabId {
  if (pathname === "/") return "hoy";
  if (pathname.startsWith("/calendario")) return "calendario";
  if (pathname.startsWith("/analitica")) return "analitica";
  if (pathname.startsWith("/objetivos")) return "objetivos";
  if (pathname.startsWith("/coach")) return "coach";
  // Rutas "dentro" de otras pestañas — no tienen pestaña propia pero hay que
  // evitar que no resalte ninguna. Asignamos la pestaña más próxima:
  // /zonas y /strava caen bajo Analítica (el punto de entrada natural).
  if (pathname.startsWith("/zonas") || pathname.startsWith("/strava")) {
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

  /** Cabecera del shell: logo + título + avatar → /ajustes */
  const header = (
    <>
      {/* Logo + marca */}
      <div className="flex items-center gap-2">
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

      {/* Avatar → Ajustes */}
      <Link
        href="/ajustes"
        aria-label={`Ajustes de ${fullName || "tu cuenta"}`}
        className="flex size-9 items-center justify-center rounded-full text-xs font-semibold transition-opacity hover:opacity-80"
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
              href={TAB_HREF[tab.id as ShellTabId]}
              className={className}
              aria-current={active ? "page" : undefined}
            >
              {children}
            </Link>
          )}
          header={header}
        >
          {children}
        </AppShell>
      </ToastProvider>
    </div>
  );
}
