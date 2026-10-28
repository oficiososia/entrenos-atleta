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
  esRutaActiva,
  type NavItem,
} from "./nav-config";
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
 * permite encender la entrada correcta. No trae ningún dato. Hasta el 28-oct
 * pintaba al pie la ficha de identidad (avatar + nombre) como enlace a
 * `/perfil`; con Perfil y Ajustes unidos, el pie es solo Ajustes, con su icono.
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
 * lo cuenta a quien mira, y `aria-current` a quien escucha.
 */
function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const activa = esRutaActiva(item.href, pathname);
  const IconoEntrada = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={activa ? "page" : undefined}
      className={cn(styles.link, activa && styles.linkOn)}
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

export function DesktopSidebar() {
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

      {/* Ajustes anclado al pie: siempre en el mismo sitio, abajo del todo. Es
          la misma puerta que la quinta pestaña del móvil (desde el 28-oct,
          Perfil y Ajustes son una sola pantalla). */}
      <div className={styles.foot}>
        <NavLink item={NAV_AJUSTES} pathname={pathname} />
      </div>
    </div>
  );
}
