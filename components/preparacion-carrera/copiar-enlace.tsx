"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import s from "./enlace-personal.module.css";

/**
 * «Copiar enlace»: el ENLACE PERSONAL a la vista (se puede seleccionar a mano)
 * y un botón que lo copia. Sin portapapeles (navegador viejo o sin permiso),
 * lo deja seleccionado para copiarlo con el dedo. El aviso, en voz alta para
 * el lector de pantalla.
 */
export function CopiarEnlace({ enlace, destacado = false }: { enlace: string; destacado?: boolean }) {
  const campo = useRef<HTMLInputElement>(null);
  const [copiado, setCopiado] = useState<"si" | "a_mano" | null>(null);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado("si");
    } catch {
      campo.current?.select();
      setCopiado("a_mano");
    }
  };
  return (
    <div className={cn(s.copiar, destacado && s.copiarDestacado)}>
      <input
        ref={campo}
        readOnly
        value={enlace}
        aria-label="Tu enlace personal"
        className={s.campoDelEnlace}
        onFocus={(e) => e.currentTarget.select()}
      />
      <Button type="button" variant={destacado ? "oro" : "outline"} size="lg" onClick={copiar} className={s.botonCopiar}>
        {copiado === "si" ? "Copiado ✓" : "Copiar enlace"}
      </Button>
      <p aria-live="polite" className={s.copiadoAviso}>
        {copiado === "si" ? "Enlace copiado. Pégalo en tus notas o mándatelo." : copiado === "a_mano" ? "Está seleccionado: cópialo a mano." : ""}
      </p>
    </div>
  );
}
