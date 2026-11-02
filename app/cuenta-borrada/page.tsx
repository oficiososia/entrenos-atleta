import type { Metadata } from "next";

import { EnlaceDeEntrada } from "@/components/entrada/enlace-de-entrada";
import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";

export const metadata: Metadata = { title: "Cuenta borrada" };

/**
 * La pantalla final de «Borrar mi cuenta»: fuera de `(app)` porque ya no hay
 * sesión ni atleta. El marco de entrada, como `/sin-vincular`.
 */
export default function CuentaBorradaPage() {
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Cuenta borrada" />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">Tus datos ya no están en Nexo.</p>
        <EnlaceDeEntrada href="/login" variante="outline">
          Ir al inicio
        </EnlaceDeEntrada>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
