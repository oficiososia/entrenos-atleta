import {
  Activity,
  BarChart3,
  Calendar,
  Gauge,
  Home,
  MessageSquare,
  Settings,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import type { ShellTab } from "@/components/ui/app-shell";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Barra de 5 pestañas del AppShell nuevo.
 * Las rutas que ya no tienen pestaña propia (/strava, /zonas, /ajustes) siguen
 * existiendo; se llega a ellas desde Analítica y desde Ajustes (avatar del header).
 */
export type ShellTabId = "hoy" | "calendario" | "analitica" | "objetivos" | "coach";

export const SHELL_TABS: ShellTab[] = [
  { id: "hoy", label: "Hoy", icon: Home },
  { id: "calendario", label: "Calendario", icon: Calendar },
  { id: "analitica", label: "Analítica", icon: BarChart3 },
  { id: "objetivos", label: "Objetivos", icon: Trophy },
  { id: "coach", label: "Coach", icon: MessageSquare },
];

/**
 * Lista legada — la mantiene el Sidebar (desktop) y el BottomNav antiguo.
 * Se conserva por compatibilidad mientras esos componentes no se eliminen del
 * árbol; en mobile ya no se usa (el layout solo monta AppShellWrapper).
 */
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Entrenos", icon: Home },
  { href: "/calendario", label: "Calendario", icon: Calendar },
  { href: "/objetivos", label: "Objetivos", icon: Trophy },
  { href: "/strava", label: "Strava", icon: Activity },
  { href: "/analitica", label: "Analítica", icon: BarChart3 },
  { href: "/zonas", label: "Zonas", icon: Gauge },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];
