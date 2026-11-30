import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { exigirPaginaPublica } from "@/lib/preparacion-carrera/pagina-publica";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirPaginaPublica`). */
export const instant = false;

/** `/preparar/borrado` — tras «Borrar todo ahora» (CHECKLIST D-04). */

export const metadata: Metadata = { title: "Datos borrados", robots: { index: false, follow: false } };

export default async function BorradoPage() {
  await exigirPaginaPublica();
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Hemos borrado tus datos" />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] leading-snug">
          Tu petición, tu plan y, si te apuntaste, tus avisos de Nexo ya no existen. Solo queda, bloqueada, la prueba de lo que aceptaste y cuándo, y una huella cifrada de tu correo si te diste de baja de los avisos de Nexo.
        </p>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
