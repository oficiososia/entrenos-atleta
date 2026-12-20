import { Activity, Gauge, MapPin, Route, Trophy } from "lucide-react";
import { iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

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
 * `/objetivos` y `/donde-entrenar` no tienen entrada propia: se llega a ellas
 * de rebote, desde Ajustes (y a «Dónde entrenar», también desde el aviso de
 * «Hoy»). Hasta el 26-oct-2026 `/tramos` e `/instalaciones` eran rutas
 * HUÉRFANAS en el móvil; ahora son una sola pantalla con su fila en Ajustes.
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
 * `<h1>` de la página—, y en la antigua `/perfil`, que no estaba en ninguna de
 * estas listas, devolvía cadena vacía y dejaba una franja de 72px sin nada.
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
  icon: ComponenteIcono;
  /**
   * Otras rutas que TAMBIÉN encienden esta entrada. Hoy solo la usa «Grupo»:
   * el chat sigue viviendo en `/coach` (los avisos ya enviados apuntan ahí) y
   * es la segunda vista de la misma pestaña.
   */
  tambien?: string[];
  /**
   * La pestaña PRINCIPAL de la barra del móvil: va en el centro, como el botón
   * redondo que sobresale (Amanecer, 2-nov-2026). Solo la lleva «Hoy». La
   * barra lateral de escritorio no la mira: allí manda el orden de la lista.
   */
  central?: boolean;
}

/**
 * Grupo PRINCIPAL — lo que el atleta abre a diario.
 *
 * Estas cuatro entradas, más Ajustes, son TAMBIÉN las cinco pestañas del
 * móvil (ver `NAV_PESTANAS` más abajo). En este orden van en la barra lateral:
 * Hoy, Calendario, Grupo, Analítica. En el móvil, desde Amanecer (2-nov-2026,
 * «quiero el hoy en el centro más grande en la parte de abajo»), Hoy pasa al
 * centro por su marca `central`: Calendario, Grupo, Hoy, Analítica, Ajustes.
 *
 * «Grupo» era «Coach» hasta el 1-nov-2026 (decisión del dueño: «la sección de
 * chat la cambiamos por esto, que es una sección más social»). Abre `/grupo`,
 * con el selector Grupo · Entrenador arriba; el chat sigue en `/coach` y
 * enciende la misma pestaña (`tambien`). Sin grupo, `/grupo` redirige al chat. La barra de pestañas
 * se DERIVA de aquí, de modo que no pueden desincronizarse. Y por eso mismo
 * esta lista no puede crecer sin pensarlo: una entrada más aquí sería una
 * sexta pestaña en el móvil, y ahí sí hay límite.
 *
 * «Objetivos» salió de aquí el 25-oct, por decisión del dueño: es algo que se
 * apunta unas pocas veces por temporada, no a diario. Se llega desde Ajustes.
 */
export const NAV_PRINCIPAL: NavItem[] = [
  { id: "hoy", href: "/", label: "Hoy", icon: iconoNexo("hoy"), central: true },
  { id: "calendario", href: "/calendario", label: "Calendario", icon: iconoNexo("calendario") },
  { id: "grupo", href: "/grupo", label: "Grupo", icon: iconoNexo("grupo"), tambien: ["/coach"] },
  { id: "analitica", href: "/analitica", label: "Analítica", icon: iconoNexo("analitica") },
];

/**
 * Ajustes — la quinta pestaña del móvil y el pie de la barra lateral.
 *
 * PERFIL Y AJUSTES SON UNA SOLA PANTALLA desde el 28-oct-2026 (decisión del
 * dueño con el rebranding de Nexo). Hasta entonces la quinta pestaña era
 * «Perfil», pintada con el avatar de iniciales, y Ajustes colgaba de ella:
 * dos pantallas con dos listas que se enlazaban la una a la otra. Ahora todo
 * lo que tenía `/perfil` —el estado de disponibilidad, zonas y objetivos, y
 * las puertas a Dónde entrenar e Integraciones— vive en `/ajustes`, y
 * `/perfil` redirige allí (`next.config.ts`). La pestaña lleva el icono
 * «ajustes» del set de Nexo, no las iniciales.
 */
export const NAV_AJUSTES: NavItem = {
  id: "ajustes",
  href: "/ajustes",
  label: "Ajustes",
  icon: iconoNexo("ajustes"),
};

/**
 * Grupo MÁS — lo que se consulta de vez en cuando. Solo existe en escritorio;
 * en el móvil se llega a todas desde Ajustes (y a Zonas y Actividades, también
 * desde Analítica).
 *
 * Las etiquetas son las que ya usa cada pantalla en su propio `<h1>`, no unas
 * inventadas aquí.
 */
export const NAV_MAS: NavItem[] = [
  { id: "zonas", href: "/zonas", label: "Zonas", icon: Gauge },
  { id: "actividades", href: "/actividades", label: "Actividades", icon: Activity },
  { id: "objetivos", href: "/objetivos", label: "Objetivos", icon: Trophy },
  { id: "donde-entrenar", href: "/donde-entrenar", label: "Dónde entrenar", icon: MapPin },
  // «Mis rutas» (18-nov-2026): en el móvil, desde Ajustes, El tiempo y la tarjeta del tiempo de «Hoy».
  { id: "rutas", href: "/rutas", label: "Mis rutas", icon: Route },
];

/**
 * La BARRA LATERAL de escritorio (estilo iPhone, 20-dic-2026): una sola lista
 * con todas las secciones, cada una con su icono, en el orden del canvas
 * («Barra lateral del atleta»): Hoy, Calendario, Analítica, Zonas, Grupo,
 * Chat y Ajustes, con Actividades, Objetivos, Mis rutas y Dónde entrenar
 * como secciones propias (decisión del 20-dic: no van dentro de Ajustes).
 * «Chat» es el chat con el entrenador, que vive en `/coach`; por eso aquí
 * «Grupo» ya no se enciende en `/coach`.
 */
export const NAV_LATERAL: NavItem[] = (() => {
  const por = (id: string) => [...NAV_PRINCIPAL, NAV_AJUSTES, ...NAV_MAS].find((i) => i.id === id)!;
  const grupo = { ...por("grupo"), tambien: undefined };
  const chat: NavItem = { id: "chat", href: "/coach", label: "Chat", icon: iconoNexo("coach") };
  return [
    por("hoy"),
    por("calendario"),
    por("analitica"),
    por("actividades"),
    por("zonas"),
    por("objetivos"),
    grupo,
    chat,
    por("rutas"),
    por("donde-entrenar"),
    NAV_AJUSTES,
  ];
})();

/**
 * Pone la entrada `central` en medio y deja las demás en su orden. No hay una
 * segunda lista con el orden del móvil escrito a mano: lo decide la marca.
 */
function conLaCentralEnMedio(items: NavItem[]): NavItem[] {
  const central = items.find((item) => item.central);
  if (!central) return items;
  const resto = items.filter((item) => item !== central);
  const mitad = Math.floor(resto.length / 2);
  return [...resto.slice(0, mitad), central, ...resto.slice(mitad)];
}

/**
 * Las cinco entradas de la barra del móvil: el grupo principal + Ajustes, con
 * Hoy en el centro (Calendario · Grupo · Hoy · Analítica · Ajustes).
 */
export const NAV_PESTANAS: NavItem[] = conLaCentralEnMedio([...NAV_PRINCIPAL, NAV_AJUSTES]);

/** Los identificadores de las cinco pestañas del móvil. */
export type ShellTabId = (typeof NAV_PESTANAS)[number]["id"];

/**
 * Barra de 5 pestañas del móvil, DERIVADA de `NAV_PESTANAS`.
 *
 * `ShellTab` es un tipo del shell, que a propósito no sabe nada de rutas: solo
 * quiere `id`, `label`, `icon` y si es la `central`. El `href` se lo pone quien monta el shell
 * (`app-shell-wrapper.tsx`), buscando por `id` en `NAV_PESTANAS`.
 */
export const SHELL_TABS: ShellTab[] = NAV_PESTANAS.map(
  ({ id, label, icon, central }) => ({ id, label, icon, central }),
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

/** ¿Está encendida esta entrada? Su ruta o cualquiera de `tambien`. */
export function esEntradaActiva(item: Pick<NavItem, "href" | "tambien">, pathname: string): boolean {
  return [item.href, ...(item.tambien ?? [])].some((href) => esRutaActiva(href, pathname));
}
