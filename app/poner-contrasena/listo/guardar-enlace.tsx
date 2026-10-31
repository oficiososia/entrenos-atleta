"use client";

import { Copy, Share2 } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { useState, useSyncExternalStore } from "react";

/**
 * La dirección de la app con «Copiar» y, donde el móvil lo deja, «Enviar»
 * (la hoja de compartir del sistema: WhatsApp, notas, correo a uno mismo).
 * Lo pinta `page.tsx` para que el atleta, recién puesta su contraseña, se
 * quede con el sitio al que volver aunque cierre la pestaña.
 */
const nada = () => () => {};
const puedeCompartir = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

export function GuardarEnlace({ url }: { url: string }) {
  const [copiado, setCopiado] = useState(false);
  const [fallo, setFallo] = useState(false);
  const compartir = useSyncExternalStore(nada, puedeCompartir, () => false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setFallo(false);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin permiso de portapapeles (algunos navegadores en http o en iframes): que lo copie a mano.
      setFallo(true);
    }
  }

  async function enviar() {
    try {
      await navigator.share({ title: "Mis entrenos", text: "Mi app de entrenos:", url });
    } catch {
      // Cancelar la hoja de compartir también lanza: no es un error que contar.
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2.5">
        <span className="min-w-0 flex-1 select-all break-all font-mono text-sm">{url}</span>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={copiar}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-sm font-medium pulsable"
        >
          {copiado ? <Icon name="hecho" className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copiado ? "Copiado" : "Copiar enlace"}
        </button>
        {compartir ? (
          <button
            type="button"
            onClick={enviar}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-sm font-medium pulsable"
          >
            <Share2 className="size-4" aria-hidden />
            Enviármelo
          </button>
        ) : null}
      </div>
      <p role="status" className="text-sm text-[color:var(--color-fg-muted)]">
        {fallo ? "No se ha podido copiar: mantén pulsado el enlace y cópialo a mano." : ""}
      </p>
    </div>
  );
}
