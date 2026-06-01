import { Calendar, Home, Activity, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Entrenos", icon: Home },
  { href: "/calendario", label: "Calendario", icon: Calendar },
  { href: "/strava", label: "Strava", icon: Activity },
];
