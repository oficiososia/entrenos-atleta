import {
  Activity,
  BarChart3,
  Calendar,
  Gauge,
  Home,
  Settings,
  Trophy,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Entrenos", icon: Home },
  { href: "/calendario", label: "Calendario", icon: Calendar },
  { href: "/objetivos", label: "Objetivos", icon: Trophy },
  { href: "/strava", label: "Strava", icon: Activity },
  { href: "/analitica", label: "Analítica", icon: BarChart3 },
  { href: "/zonas", label: "Zonas", icon: Gauge },
  // `/ajustes` es el unico sitio donde vive el opt-in de avisos push: sin
  // esta entrada solo se llegaba escribiendo la URL a mano.
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];
