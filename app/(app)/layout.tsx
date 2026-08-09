import { requireAthlete } from "@/lib/auth";
import { AppShellWrapper } from "@/components/layout/app-shell-wrapper";

/**
 * Layout del grupo (app) — monta el AppShell con cabecera + barra de 5 pestañas.
 *
 * Es un Server Component: lee el atleta autenticado aquí (requireAthlete hace
 * redirect si la sesión expiró) y baja las iniciales al wrapper client sin
 * exponer el objeto completo.
 */

function buildInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).slice(0, 2);
  if (parts.length === 0) return "?";
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const athlete = await requireAthlete();
  const fullName = `${athlete.first_name} ${athlete.last_name}`.trim();
  const initials = buildInitials(fullName);

  return (
    <AppShellWrapper fullName={fullName} initials={initials}>
      {children}
    </AppShellWrapper>
  );
}
