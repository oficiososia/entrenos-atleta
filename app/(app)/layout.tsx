import { requireAthlete } from "@/lib/auth";
import { AppShellWrapper } from "@/components/layout/app-shell-wrapper";

/**
 * Layout del grupo (app) — monta el AppShell con la barra de 5 pestañas.
 *
 * Es un Server Component: `requireAthlete` hace redirect si la sesión expiró,
 * así que ninguna pantalla de la app se pinta sin atleta.
 *
 * Hasta el 28-oct bajaba también el nombre y las iniciales al wrapper, para el
 * avatar de la pestaña «Perfil» y la ficha de identidad de la barra lateral.
 * Con Nexo, Perfil y Ajustes son UNA pantalla («Ajustes») y su pestaña lleva
 * el icono de ajustes, no las iniciales: ya no hay nada que bajar.
 *
 * El `LucideProvider` del trazo de la marca vivía aquí; subió a `app/layout.tsx`
 * para cubrir también el acceso, el alta y los errores.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAthlete();
  return <AppShellWrapper>{children}</AppShellWrapper>;
}
