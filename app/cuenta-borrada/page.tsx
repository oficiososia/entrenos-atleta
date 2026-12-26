import type { Metadata } from "next";

import Link from "next/link";

import {
  BotoneraDeEntrar,
  MarcaDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  botonPrincipalDeEntrar,
} from "@/components/entrar/pantalla-de-entrar";
import { buttonClassName } from "@/components/ui/button-clases";

export const metadata: Metadata = { title: "Cuenta borrada" };

/**
 * La pantalla final de «Borrar mi cuenta»: fuera de `(app)` porque ya no hay
 * sesión ni atleta. Con las piezas de Entrar, como `/sin-vincular`.
 */
export default function CuentaBorradaPage() {
  return (
    <PantallaDeEntrar>
      <MarcaDeEntrar />
      <TituloDeEntrar titulo="Cuenta borrada">Tus datos ya no están en Nexo.</TituloDeEntrar>
      <BotoneraDeEntrar>
        <Link href="/login" className={buttonClassName({ variant: "oro", size: "lg", className: botonPrincipalDeEntrar })}>
          Ir al inicio
        </Link>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
