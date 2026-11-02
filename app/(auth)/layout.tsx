import { redirect } from "next/navigation";

import { MarcoDeEntrada } from "@/components/entrada/marco-de-entrada";
import { getCurrentUser } from "@/lib/auth";

/**
 * El acceso (`/login`, `/recuperar`): a quien ya tiene sesión lo manda a Hoy;
 * al resto, el marco de entrada de Amanecer (2-nov-2026): cielo a pantalla
 * completa, el logo N, el titular en display y el formulario en vidrio. Hasta
 * el 2-nov era una columna sobre el fondo liso y, en escritorio, un panel a la
 * derecha con una frase y el perfil de zonas Z1–Z8; el cielo lo sustituye.
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");

  return <MarcoDeEntrada>{children}</MarcoDeEntrada>;
}
