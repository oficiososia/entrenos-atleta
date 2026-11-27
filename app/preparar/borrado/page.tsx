import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { exigirPaginaPublica } from "@/lib/preparacion-carrera/pagina-publica";

/** `/preparar/borrado` — tras «Borrar todo ahora» (CHECKLIST D-04). */

export const metadata: Metadata = { title: "Datos borrados", robots: { index: false, follow: false } };

export default async function BorradoPage() {
  await exigirPaginaPublica();
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Hemos borrado tus datos" />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] leading-snug">
          Tu petición, tu informe y, si estabas, tu entrada en la lista de correos ya no existen. Solo queda, bloqueada, la prueba de lo que aceptaste y cuándo, y una huella cifrada de tu correo si te diste de baja de los correos comerciales.
        </p>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
