"use client";

import { Copy, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { botonSecundarioDeEntrar, estilosDeEntrar as styles } from "@/components/entrar/pantalla-de-entrar";
import { Icon } from "@/components/ui/icon";

/**
 * La dirección de la app con «Copiar» y, donde el móvil lo deja, «Enviar»
 * (la hoja de compartir del sistema: WhatsApp, notas, correo a uno mismo).
 * Lo pinta `page.tsx` para que el atleta, recién puesta su contraseña, se
 * quede con el sitio al que volver aunque cierre la pestaña. Los dos botones
 * son el secundario de las pantallas de Entrar (relleno gris, sin borde).
 */
const boton = botonSecundarioDeEntrar;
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
    <>
      <p className={styles.direccion} translate="no">{url}</p>
      <div className={styles.pareja}>
        <button type="button" onClick={copiar} className={boton}>
          {copiado ? <Icon name="hecho" size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
          {copiado ? "Copiado" : "Copiar enlace"}
        </button>
        {compartir ? (
          <button type="button" onClick={enviar} className={boton}>
            <Share2 size={18} aria-hidden />
            Enviármelo
          </button>
        ) : null}
      </div>
      <p role="status" className={fallo ? undefined : "sr-only"}>
        {fallo ? "No se ha podido copiar: mantén pulsado el enlace y cópialo a mano." : copiado ? "Enlace copiado." : ""}
      </p>
    </>
  );
}
