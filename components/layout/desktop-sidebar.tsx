"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NexoLogo } from "@/components/brand/nexo-logo";
import { TRAZO_ICONO, TRAZO_ICONO_ACTIVO } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import {
  NAV_AJUSTES,
  NAV_MAS,
  NAV_PRINCIPAL,
  esEntradaActiva,
  esRutaActiva,
  type NavItem,
} from "./nav-config";
import { CAMBIAR_DE_PESTANA } from "./transiciones";
import styles from "./desktop-sidebar.module.css";

/**
 * DesktopSidebar — la navegación de la app a partir de 1024px.
 *
 * Sustituye al `components/layout/sidebar.tsx` que había, que llevaba muerto
 * desde que entró el AppShell: nadie lo montaba, tiraba de la lista legada
 * `NAV_ITEMS` (sin Coach ni Mi semana, y con la primera entrada llamada
 * «Entrenos» en vez de «Hoy») y se colocaba con `lg:fixed lg:inset-y-0`, es
 * decir anclándose al VIEWPORT. Esto último no era un detalle: el shell
 * completo se apoya en que las capas se anclan a ÉL y no a la ventana, y una
 * barra `fixed` rompía esa propiedad. Aquí es un hijo más del shell, en flujo
 * normal dentro de la fila.
 *
 * Es Client Component por una sola razón, `usePathname()`, que es lo que le
 * permite encender la entrada correcta. No trae ningún dato: el nombre del
 * atleta le llega del layout. Al pie, el nombre (14/600) con «Ajustes» debajo,
 * como un solo enlace a `/ajustes`: es el único sitio del escritorio donde se
 * ve quién ha entrado. Sin el avatar de iniciales de antes del 28-oct.
 *
 * Y no tiene ni una rama por ancho de pantalla. Que solo se vea en escritorio
 * lo resuelve el hueco que le da el shell, que está apagado por debajo de
 * 1024px. Ver la cabecera de `desktop-sidebar.module.css`.
 */

/** Un grupo de la barra: su rótulo y sus entradas. */
function NavGroup({
  label,
  items,
  pathname,
}: {
  label: string;
  items: NavItem[];
  pathname: string;
}) {
  return (
    <div>
      <p className={styles.groupLabel}>{label}</p>
      <div className={styles.group}>
        {items.map((item) => (
          <NavLink key={item.id} item={item} pathname={pathname} />
        ))}
      </div>
    </div>
  );
}

/**
 * Una entrada. `aria-current="page"` además del estilo: el resalte se
 * lo cuenta a quien mira, y `aria-current` a quien escucha. Sin pastilla
 * (handoff, «Barra de pestañas»): activa = tinta, 600 y trazo 2; inactiva =
 * `fg-subtle`, 500 y trazo 1.75.
 */
function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const activa = esEntradaActiva(item, pathname);
  const IconoEntrada = item.icon;
  return (
    <Link
      href={item.href}
      // Como la barra de pestañas del móvil: un fundido, sin deslizar.
      transitionTypes={CAMBIAR_DE_PESTANA}
      aria-current={activa ? "page" : undefined}
      className={cn("pulsable", styles.link, activa && styles.linkOn)}
      // El paso «Calendario» del recorrido, como la pestaña del móvil (`app-shell-wrapper.tsx`).
      data-tour={item.id === "calendario" ? "nav-calendario" : undefined}
    >
      <IconoEntrada
        className={styles.linkIcon}
        aria-hidden
        strokeWidth={activa ? TRAZO_ICONO_ACTIVO : TRAZO_ICONO}
      />
      {item.label}
    </Link>
  );
}

/** El pie: el nombre del atleta con «Ajustes» debajo, un solo enlace. */
function Pie({ fullName, pathname }: { fullName: string; pathname: string }) {
  const activa = esRutaActiva(NAV_AJUSTES.href, pathname);
  const IconoAjustes = NAV_AJUSTES.icon;
  return (
    <Link
      href={NAV_AJUSTES.href}
      transitionTypes={CAMBIAR_DE_PESTANA}
      aria-current={activa ? "page" : undefined}
      className={cn("pulsable", styles.cuenta, activa && styles.cuentaOn)}
    >
      <IconoAjustes
        className={styles.linkIcon}
        aria-hidden
        strokeWidth={activa ? TRAZO_ICONO_ACTIVO : TRAZO_ICONO}
      />
      <span className={styles.cuentaTexto}>
        {fullName && <span className={styles.cuentaNombre}>{fullName}</span>}
        <span className={styles.cuentaAjustes}>{NAV_AJUSTES.label}</span>
      </span>
    </Link>
  );
}

export function DesktopSidebar({ fullName }: { fullName: string }) {
  const pathname = usePathname();

  return (
    <div className={styles.sidebar}>
      <div className={styles.brand}>
        <NexoLogo size={22} className={styles.brandName} />
      </div>

      {/* `aria-label` y no solo `<nav>`: la app ya tiene otra navegación con el
          mismo papel —la barra de pestañas del móvil, etiquetada «Navegación
          principal»— y aunque las dos nunca se VEN a la vez, las dos están en
          el DOM a la vez. Sin etiquetas distintas, un lector de pantalla
          anuncia dos «navegación» idénticas y no hay forma de saber cuál es
          cuál. */}
      <nav className={styles.nav} aria-label="Navegación lateral">
        <NavGroup label="Principal" items={NAV_PRINCIPAL} pathname={pathname} />
        <NavGroup label="Más" items={NAV_MAS} pathname={pathname} />
      </nav>

      {/* Quién ha entrado y Ajustes, anclados al pie: siempre en el mismo
          sitio, abajo del todo. Es la misma puerta que la quinta pestaña del
          móvil (desde el 28-oct, Perfil y Ajustes son una sola pantalla). */}
      <div className={styles.foot}>
        <Pie fullName={fullName} pathname={pathname} />
      </div>
    </div>
  );
}
