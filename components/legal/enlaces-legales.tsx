import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * LOS TRES TEXTOS LEGALES, a mano (auditoría 10-nov-2026, R-08: «ni Nexo ni
 * la app del entrenador enlazan la política o los términos»; RGPD art. 12.1,
 * «de fácil acceso»). Una línea de enlaces pequeños: Privacidad · Términos ·
 * Aviso legal.
 *
 * Lo pintan el pie de las pantallas de entrada (`components/entrada/marco-de-entrada.tsx`:
 * acceso, recuperar, alta, poner contraseña, sin vincular, cuenta borrada, 404
 * y errores) y el pie de los propios textos legales (`marco-legal.tsx`), para
 * saltar de uno a otro. Dentro de la app, la fila de Ajustes la pone el agente
 * de consentimientos en `app/(app)/ajustes/(inicio)/page.tsx`.
 *
 * `tono="cielo"`: sobre el cielo de las pantallas de entrada (color del cielo);
 * `tono="texto"`: sobre una tarjeta (color de texto suave). Enlaces de verdad,
 * sin JavaScript, con ≥ 44 px de alto para el dedo.
 */
export const TEXTOS_LEGALES = [
  { href: "/privacidad", texto: "Privacidad" },
  { href: "/terminos", texto: "Términos" },
  { href: "/aviso-legal", texto: "Aviso legal" },
] as const;

export function EnlacesLegales({
  tono = "cielo",
  className,
}: {
  tono?: "cielo" | "texto";
  className?: string;
}) {
  return (
    <nav aria-label="Textos legales" className={className}>
      <ul
        className={cn(
          "flex flex-wrap items-center justify-center gap-x-1 text-[length:var(--fs-3)] font-semibold",
          tono === "cielo" ? "text-[color:var(--cielo-tx)]" : "text-[color:var(--color-fg-subtle)]",
        )}
      >
        {TEXTOS_LEGALES.map((t, i) => (
          <li key={t.href} className="flex items-center">
            {i > 0 ? (
              <span aria-hidden className="px-0.5 opacity-60">
                ·
              </span>
            ) : null}
            <Link
              href={t.href}
              className="pulsable inline-flex min-h-11 items-center rounded-[var(--radio-pildora)] px-2 underline-offset-2 hover:underline"
            >
              {t.texto}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
