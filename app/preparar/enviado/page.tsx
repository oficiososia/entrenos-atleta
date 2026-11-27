import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { exigirPaginaPublica } from "@/lib/preparacion-carrera/pagina-publica";

/** `/preparar/enviado` — tras pedir: mira tu correo (doble confirmación, CHECKLIST B-01). */

export const metadata: Metadata = { title: "Mira tu correo", robots: { index: false, follow: false } };

export default async function EnviadoPage({ searchParams }: { searchParams: Promise<{ otro?: string }> }) {
  await exigirPaginaPublica();
  const { otro } = await searchParams;
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Mira tu correo" />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] leading-snug text-[color:var(--color-fg)]">
          {otro
            ? "Te hemos enviado un enlace nuevo. El anterior ya no vale."
            : "Te hemos enviado un correo para confirmar tu dirección. Hasta que lo confirmes no preparamos nada, y si no lo confirmas en 72 horas borramos lo que has escrito."}
        </p>
        <p className="mt-3 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">¿No llega? Mira en la carpeta de correo no deseado.</p>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
