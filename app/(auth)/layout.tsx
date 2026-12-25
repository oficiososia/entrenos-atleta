import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";

/**
 * El acceso (`/bienvenida`, `/login`, `/recuperar`): a quien ya tiene sesión
 * lo manda a Hoy; al resto, su pantalla. El marco ya no va aquí: cada pantalla
 * pinta el suyo (`components/entrar/pantalla-de-entrar.tsx`, 23-dic-2026),
 * porque un layout persiste entre rutas y dentro de él no hay entrada ni
 * salida que animar, y la bienvenida lleva un fondo que las otras no.
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");

  return children;
}
