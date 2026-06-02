import {
  Activity,
  BarChart3,
  Calendar,
  Gauge,
  Home,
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
];
