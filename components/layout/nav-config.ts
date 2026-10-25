import {
  Activity,
  BarChart3,
  Calendar,
  Gauge,
  Home,
  MapPin,
  MessageSquare,
  Route,
  Settings,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import type { ShellTab } from "@/components/ui/app-shell";

/**
 * La navegación de la app del atleta. ÚNICA FUENTE: la barra de 5 pestañas del
 * móvil y la barra lateral de escritorio salen las dos de aquí.
 *
 * Antes había dos listas que no se hablaban: `SHELL_TABS` (las cinco pestañas
 * reales) y `NAV_ITEMS` (una lista legada de siete entradas que solo usaban un
 * `Sidebar` y un `BottomNav` que ya no montaba nadie). Discrepaban en lo
 * evidente —la primera entrada se llamaba «Hoy» en una y «Entrenos» en la
 * otra— y en lo que importa: `NAV_ITEMS` no tenía ni Coach ni Mi semana. Los
 * tres componentes muertos se han borrado y con ellos esa segunda lista.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ DOS GRUPOS Y NO UNO
 * ─────────────────────────────────────────────────────────────────────────
 * En móvil caben cinco pestañas y por eso `/zonas`, `/actividades`, `/ajustes/disponibilidad`,
 * `/objetivos`, `/tramos` e `/instalaciones` no tienen entrada propia: se llega
 * a ellas de rebote (las cuatro primeras, desde el perfil y Ajustes). Y dos de ellas ni eso — `/tramos` e `/instalaciones` son hoy rutas
 * HUÉRFANAS: existen, funcionan, y no hay un solo enlace en toda la app que
 * lleve a ninguna de las dos.
 *
 * En escritorio no hay límite de cinco. La barra lateral las recupera todas,
 * repartidas en «Principal» (lo que se abre a diario) y «Más» (lo que se
 * consulta de vez en cuando), con Ajustes anclado al pie.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AQUÍ VIVÍA `tituloDeRuta`, Y POR QUÉ YA NO
 * ─────────────────────────────────────────────────────────────────────────
 * Hubo una función que devolvía la etiqueta de la ruta actual para pintarla en
 * la cabecera pegada a partir de 1024px. Se borró el 27-ago con la cabecera
 * misma. El defecto que la tumbó se ve en las capturas: en `/analitica`,
 * `/objetivos`, `/ajustes`, `/ajustes/disponibilidad`, `/actividades` y `/calendario` la misma
 * palabra salía dos veces seguidas y en dos tamaños —una aquí y otra como
 * `<h1>` de la página—, y en `/perfil`, que no está en ninguna de estas
 * listas, devolvía cadena vacía y dejaba una franja de 72px sin nada dentro.
 *
 * El título lo lleva LA PÁGINA, en los tres anchos. Es la aplicación directa
 * del §2 bis del contrato: el título de la cabecera nacía en `lg:` y en el
 * teléfono no existe, así que era vocabulario inventado. Si algún día hace
 * falta saber en qué pantalla estás sin mirar el contenido, ya está resuelto y
 * sin texto nuevo: la entrada encendida de la barra lateral, que sale de estas
 * mismas listas vía `esRutaActiva`.
 */
export interface NavItem {
  /**
   * Identidad estable de la entrada, independiente de su ruta. Es lo que
   * `AppShell` usa como `id` de pestaña, así que cambiar un `href` no obliga a
   * tocar nada más.
   */
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Grupo PRINCIPAL — lo que el atleta abre a diario.
 *
 * Estas cuatro entradas, en este orden, son TAMBIÉN las cuatro primeras
 * pestañas del móvil (ver `SHELL_TABS` más abajo); la quinta es la del perfil.
 * La barra de pestañas se DERIVA de aquí, de modo que no pueden
 * desincronizarse. Y por eso mismo esta lista no puede crecer sin pensarlo:
 * una entrada más aquí sería una sexta pestaña en el móvil, y ahí sí hay
 * límite.
 *
 * «Objetivos» salió de aquí el 25-oct, por decisión del dueño: es algo que se
 * apunta unas pocas veces por temporada, no a diario, y su hueco en la barra lo
 * ocupa el perfil del atleta, que es desde donde se llega a Objetivos (y a
 * Disponibilidad, Integraciones y Ajustes). Ver `NAV_CUENTA`.
 */
export const NAV_PRINCIPAL: NavItem[] = [
  { id: "hoy", href: "/", label: "Hoy", icon: Home },
  { id: "calendario", href: "/calendario", label: "Calendario", icon: Calendar },
  { id: "analitica", href: "/analitica", label: "Analítica", icon: BarChart3 },
  { id: "coach", href: "/coach", label: "Coach", icon: MessageSquare },
];

/**
 * El perfil — la quinta pestaña del móvil, y la que sustituye a la cabecera.
 *
 * En la barra se pinta con el AVATAR del atleta (sus iniciales) en vez de un
 * icono: así la pestaña dice «tú» sin más texto, como en Strava o en la App
 * Store. El `icon` es el respaldo para cuando no hay iniciales.
 *
 * La etiqueta es «Perfil» y no «Tú»: la regla de la casa es que la etiqueta de
 * navegación repite la palabra que el atleta va a ver arriba de la pantalla, y
 * la de `/perfil` dice «Mi perfil». «Tú» es más simpático, pero es una palabra
 * que solo existiría en la barra.
 */
export const NAV_PERFIL: NavItem = {
  id: "perfil",
  href: "/perfil",
  label: "Perfil",
  icon: UserRound,
};

/** Objetivos: vive dentro del perfil (móvil) y en el grupo de la cuenta (escritorio). */
export const NAV_OBJETIVOS: NavItem = {
  id: "objetivos",
  href: "/objetivos",
  label: "Objetivos",
  icon: Trophy,
};

/**
 * Grupo MÁS — lo que se consulta de vez en cuando. Solo existe en escritorio.
 *
 * Las etiquetas son las que ya usa cada pantalla en su propio `<h1>`, no unas
 * inventadas aquí: «Mi semana» lleva la ese minúscula porque así se llama la
 * pantalla desde que se escribió.
 */
export const NAV_MAS: NavItem[] = [
  { id: "zonas", href: "/zonas", label: "Zonas", icon: Gauge },
  { id: "actividades", href: "/actividades", label: "Actividades", icon: Activity },
  { id: "tramos", href: "/tramos", label: "Tramos", icon: Route },
  {
    id: "instalaciones",
    href: "/instalaciones",
    label: "Instalaciones",
    icon: MapPin,
  },
];

/**
 * Ajustes va aparte porque va aparte EN PANTALLA: anclado al pie de la barra
 * lateral, separado de los dos grupos. Meterlo dentro de `NAV_MAS` lo dejaría
 * en medio de una lista y perdería justo lo que lo hace fácil de encontrar —
 * que siempre está en el mismo sitio, abajo del todo.
 */
export const NAV_AJUSTES: NavItem = {
  id: "ajustes",
  href: "/ajustes",
  label: "Ajustes",
  icon: Settings,
};

/**
 * El grupo de la CUENTA en escritorio, al pie de la barra lateral: el perfil
 * (con el avatar), Objetivos —que vive dentro del perfil— y Ajustes.
 */
export const NAV_CUENTA: NavItem[] = [NAV_PERFIL, NAV_OBJETIVOS, NAV_AJUSTES];

/** Las cinco entradas de la barra del móvil: el grupo principal + el perfil. */
export const NAV_PESTANAS: NavItem[] = [...NAV_PRINCIPAL, NAV_PERFIL];

/** Los identificadores de las cinco pestañas del móvil. */
export type ShellTabId = (typeof NAV_PESTANAS)[number]["id"];

/**
 * Barra de 5 pestañas del móvil, DERIVADA de `NAV_PESTANAS`.
 *
 * `ShellTab` es un tipo del shell, que a propósito no sabe nada de rutas: solo
 * quiere `id`, `label` e `icon`. El `href` se lo pone quien monta el shell
 * (`app-shell-wrapper.tsx`), buscando por `id` en `NAV_PESTANAS`; el avatar de
 * la pestaña del perfil, también.
 */
export const SHELL_TABS: ShellTab[] = NAV_PESTANAS.map(
  ({ id, label, icon }) => ({ id, label, icon }),
);

/**
 * ¿Está la ruta actual DENTRO de esta entrada de navegación?
 *
 * La regla la traía ya el `BottomNav` viejo y sigue siendo la correcta: «/» es
 * EXACTA —si no, estaría encendida en todas las pantallas de la app— y el
 * resto va por prefijo, para que `/calendario/dia/2026-08-26` mantenga
 * Calendario encendido y `/actividades/i123` mantenga Actividades.
 *
 * El prefijo se compara con la barra puesta (`/zonas/`) además de con la ruta
 * exacta. Sin eso, una futura `/zonas-extra` encendería Zonas.
 */
export function esRutaActiva(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
