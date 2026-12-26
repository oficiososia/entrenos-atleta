import type { Metadata } from "next";

import { PantallaDeEntrar } from "@/components/entrar/pantalla-de-entrar";

import { PonerContrasena } from "./formulario";

/**
 * `/poner-contrasena` — adonde llevan el enlace de acceso que manda el entrenador
 * (vía `/auth/enlace`), y el correo de la invitación del alta y el
 * de «He olvidado mi contraseña» (vía `/auth/confirm`). Fuera de `(auth)`, que
 * echa a quien ya tiene sesión, y de `(app)`, que la exige.
 */

export const metadata: Metadata = { title: "Contraseña", robots: { index: false, follow: false } };

export default async function PonerContrasenaPage({
  searchParams,
}: {
  searchParams: Promise<{ enlace?: string }>;
}) {
  const { enlace } = await searchParams;
  return (
    <PantallaDeEntrar>
      <PonerContrasena caducado={enlace === "caducado"} />
    </PantallaDeEntrar>
  );
}
