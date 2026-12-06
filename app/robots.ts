import type { MetadataRoute } from "next";

import { reglasDeRobots } from "@/lib/seguridad/robots";

/** `/robots.txt`: las reglas, en `lib/seguridad/robots.ts`. */
export default function robots(): MetadataRoute.Robots {
  return reglasDeRobots();
}
