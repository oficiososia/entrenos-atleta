"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { LogoDeMarca } from "@/components/brand/logo-de-marca";
import { MARCA_POR_DEFECTO, marca } from "@/marcas";
import { TRAZO_ICONO, TRAZO_ICONO_ACTIVO } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import { NAV_LATERAL, esEntradaActiva, type NavItem } from "./nav-config";
import { CAMBIAR_DE_PESTANA } from "./transiciones";
import styles from "./desktop-sidebar.module.css";

/**
 * DesktopSidebar — la navegación de la app a partir de 1024px.
 *
 * ESTILO iPHONE (20-dic-2026, canvas «Barra lateral del atleta»): una barra
 * oscura (`--lateral-*`, del kit de marca: en Nexo, Noche) con el logo del
 * club arriba, las secciones con su icono (la elegida en el acento), la sesión de hoy en
 * pequeño, la próxima carrera con su cuenta atrás y, al pie, el atleta y su
 * entrenador. Se PLIEGA a iconos con el botón de arriba; sin elección del
 * atleta, se pliega sola por debajo de 1200px (la ventana de 1056 del canvas).
 * La elección se guarda en este navegador (`localStorage`).
 *
 * «Mis rutas» y «Dónde entrenar» son secciones propias, no van dentro de
 * Ajustes; «Chat» es el chat con el entrenador (`/coach`), que ya existía.
 *
 * Lo que necesita datos (la sesión, la carrera, el entrenador, los sin leer)
 * le llega del layout como huecos de Server Components (`resumen-lateral.tsx`).
 * Que solo se vea en escritorio lo decide el hueco del shell
 * (`.sidebarSlot` en `shell.module.css`).
 */

type Plegado = "auto" | "abierta" | "plegada";
const CLAVE = "nexo:lateral";

function NavLink({ item, pathname, extra }: { item: NavItem; pathname: string; extra?: ReactNode }) {
  const activa = esEntradaActiva(item, pathname);
  const IconoEntrada = item.icon;
  return (
    <Link
      href={item.href}
      title={item.label}
      // Como la barra de pestañas del móvil: un fundido, sin deslizar.
      transitionTypes={CAMBIAR_DE_PESTANA}
      aria-current={activa ? "page" : undefined}
      className={cn("pulsable", styles.link, activa && styles.linkOn)}
    >
      <IconoEntrada
        className={styles.linkIcon}
        aria-hidden
        strokeWidth={activa ? TRAZO_ICONO_ACTIVO : TRAZO_ICONO}
      />
      <span className={styles.linkTexto}>{item.label}</span>
      {extra}
    </Link>
  );
}

function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function DesktopSidebar({
  fullName,
  resumen,
  entrenador,
  sinLeer,
}: {
  fullName: string;
  /** La sesión de hoy y la próxima carrera (Server Component en su Suspense). */
  resumen?: ReactNode;
  /** «Entrenador: …» bajo el nombre. */
  entrenador?: ReactNode;
  /** La insignia de mensajes sin leer de «Chat». */
  sinLeer?: ReactNode;
}) {
  const pathname = usePathname();
  const [plegado, setPlegado] = useState<Plegado>("auto");

  // Lo que eligió el atleta, leído al montar (en el servidor no hay
  // localStorage: hasta aquí manda «auto», que lo decide el CSS).
  useEffect(() => {
    const guardado = window.localStorage.getItem(CLAVE);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con localStorage al montar
    if (guardado === "abierta" || guardado === "plegada") setPlegado(guardado);
  }, []);

  function alternar() {
    // En «auto», lo que se ve depende del ancho: el botón hace lo contrario.
    const vePlegada =
      plegado === "plegada" || (plegado === "auto" && window.matchMedia("(max-width: 1199px)").matches);
    const siguiente: Plegado = vePlegada ? "abierta" : "plegada";
    setPlegado(siguiente);
    window.localStorage.setItem(CLAVE, siguiente);
  }

  return (
    <div className={styles.sidebar} data-plegado={plegado}>
      <div className={styles.brand}>
        <span className={styles.logo}>
          <LogoDeMarca size={26} tone="light" />
        </span>
        <button
          type="button"
          onClick={alternar}
          className={cn("pulsable", styles.plegar)}
          aria-label="Plegar o desplegar la barra"
          title="Plegar o desplegar la barra"
        >
          <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M9 4v16" />
          </svg>
        </button>
      </div>

      {/* `aria-label` propio: la barra de pestañas del móvil también está en
          el DOM («Navegación principal») y un lector tiene que distinguirlas. */}
      <nav className={styles.nav} aria-label="Navegación lateral">
        {NAV_LATERAL.map((item) => (
          <NavLink key={item.id} item={item} pathname={pathname} extra={item.id === "chat" ? sinLeer : undefined} />
        ))}
      </nav>

      {resumen ? <div className={styles.soloAbierta}>{resumen}</div> : null}

      <div className={styles.pie}>
        <span className={styles.avatar} aria-hidden>
          {iniciales(fullName) || "·"}
        </span>
        <span className={cn(styles.pieTexto, styles.soloAbierta)}>
          {fullName ? <span className={styles.pieNombre}>{fullName}</span> : null}
          {entrenador}
        </span>
      </div>
      {/* «by Nexo», abajo y discreto, debajo del atleta y su entrenador (el
          usuario, 20-dic-2026: arriba solo el logo del club). */}
      {marca.id !== MARCA_POR_DEFECTO ? (
        <p className={cn(styles.byNexo, styles.soloAbierta)}>by Nexo</p>
      ) : null}
    </div>
  );
}
