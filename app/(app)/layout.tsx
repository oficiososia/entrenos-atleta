import { requireAthlete } from "@/lib/auth";
import { AppShellWrapper } from "@/components/layout/app-shell-wrapper";
import { VigiaDeLaUbicacion } from "@/components/meteo/vigia-de-la-ubicacion";

/**
 * Layout del grupo (app) — monta el AppShell con la barra de 5 pestañas.
 *
 * Es un Server Component: `requireAthlete` hace redirect si la sesión expiró,
 * así que ninguna pantalla de la app se pinta sin atleta.
 *
 * Baja el NOMBRE del atleta al wrapper, para el pie de la barra lateral de
 * escritorio (nombre + «Ajustes»): es el único sitio del escritorio donde se
 * ve quién ha entrado. Las iniciales ya no: con Nexo, Perfil y Ajustes son UNA
 * pantalla y su pestaña lleva el icono de ajustes, no un avatar.
 *
 * El `LucideProvider` del trazo de la marca vivía aquí; subió a `app/layout.tsx`
 * para cubrir también el acceso, el alta y los errores.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const athlete = await requireAthlete();
  const fullName = `${athlete.first_name ?? ""} ${athlete.last_name ?? ""}`.trim();
  return (
    <AppShellWrapper fullName={fullName}>
      {children}
      {/* «Usar mi ubicación» (concedido una vez): decide en el cliente si el
          tiempo es el de donde estás. No pinta nada (components/meteo). */}
      <VigiaDeLaUbicacion />
    </AppShellWrapper>
  );
}
