"use client";

import { Copy, Share2 } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";

import { buttonClassName } from "@/components/ui/button-clases";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import g from "./guarda-esta-pagina.module.css";
import { useNavegadorDeApp } from "./recordatorios-del-plan";

/**
 * «GUARDA ESTA PÁGINA»: el ENLACE PERSONAL de una petición pública
 * (`/preparar/mis-datos/<ficha>`), en pequeño y DEBAJO del estado (3-dic: al
 * enviar el formulario se llega aquí, con la dirección ya en la barra; el
 * plan aparece en esta misma página). «Copiar enlace» y, donde el navegador
 * tiene la hoja de compartir del sistema, «Compartir» (notas, WhatsApp, correo
 * a uno mismo). Sin portapapeles (navegador viejo, sin permiso), el enlace
 * aparece seleccionado para copiarlo a mano. El aviso de que no se puede
 * recuperar es un hecho (solo se guarda su huella cifrada): no se quita.
 * La pinta `pagina-del-enlace-personal.tsx`: pendiente, entera bajo «Cómo va»;
 * con el plan listo (el plan va PRIMERO), `compacta` (una línea: título,
 * Copiar y Compartir) sobre el plan y entera en la página de «Tus datos»
 * (`/datos`, 6-dic). Dentro del navegador de una app (Instagram & cía.) no hay
 * favoritos ni pantalla de inicio: la pista dice qué hacer allí (4-dic).
 */
const nada = () => () => {};
const puedeCompartir = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

export function GuardaEstaPagina({ enlace, compacta = false, className, conAvisoPorCorreo = false }: { enlace: string; compacta?: boolean; className?: string; conAvisoPorCorreo?: boolean }) {
  const campo = useRef<HTMLInputElement>(null);
  const [copiado, setCopiado] = useState<"si" | "a_mano" | null>(null);
  const compartir = useSyncExternalStore(nada, puedeCompartir, () => false);
  const dentroDeApp = useNavegadorDeApp();

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado("si");
    } catch {
      setCopiado("a_mano");
      // El campo aparece en este mismo render: seleccionarlo en el siguiente cuadro.
      requestAnimationFrame(() => campo.current?.select());
    }
  }

  async function enviar() {
    try {
      await navigator.share({ title: "Tu plan de carrera", url: enlace });
    } catch {
      // Cerrar la hoja de compartir también lanza: no es un error que contar.
    }
  }

  const boton = buttonClassName({ variant: "outline", size: compacta ? "sm" : "md", className: g.boton });
  const botones = (
    <>
      <button type="button" onClick={copiar} className={boton}>
        {copiado === "si" ? <Icon name="hecho" className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copiado === "si" ? "Copiado" : compacta ? "Copiar" : "Copiar enlace"}
      </button>
      {compartir ? (
        <button type="button" onClick={enviar} className={boton}>
          <Share2 className="size-4" aria-hidden />
          Compartir
        </button>
      ) : null}
    </>
  );
  const aMano = copiado === "a_mano" ? <input ref={campo} readOnly value={enlace} aria-label="Tu enlace personal" className={g.campo} onFocus={(e) => e.currentTarget.select()} /> : null;
  const voz = copiado === "si" ? "Enlace copiado: pégalo en tus notas o mándatelo." : copiado === "a_mano" ? "No se ha podido copiar: está seleccionado, cópialo a mano." : "";

  // La TIRA de una línea sobre el plan listo (el plan va primero): título y botones, sin pista ni aviso.
  if (compacta) {
    return (
      <section className={cn(g.tira, className)} aria-label="Guarda esta página">
        <p className={g.titulo}>Guarda esta página</p>
        {botones}
        {aMano}
        <p aria-live="polite" className={copiado === "a_mano" ? g.hecho : "sr-only"}>
          {voz}
        </p>
      </section>
    );
  }
  return (
    <section className={cn(g.guarda, className)} aria-label="Guarda esta página">
      <p className={g.titulo}>Guarda esta página</p>
      <p className={g.pista}>
        {dentroDeApp
          ? `Es tu acceso a tu plan y a tus datos. Estás dentro de ${dentroDeApp.app}: mándate el enlace por WhatsApp o ábrelo en ${dentroDeApp.sistema === "ios" ? "Safari" : dentroDeApp.sistema === "android" ? "Chrome" : "tu navegador"} para no perderlo.`
          : "Es tu acceso a tu plan y a tus datos: añádela a favoritos o a tu pantalla de inicio."}
      </p>
      <div className={g.botones}>{botones}</div>
      {aMano}
      <p aria-live="polite" className={g.hecho}>
        {voz}
      </p>
      <p className={g.aviso}>
        {/* (55) Con el aviso por correo, se la mandamos UNA vez (cifrada hasta entonces); si no, nunca. */}
        {conAvisoPorCorreo
          ? "Te la mandamos una vez por correo cuando esté listo y borramos tu correo. Aparte de eso no podemos recuperarla: solo guardamos una huella cifrada. Si la pierdes, se borrará sola 30 días después de la carrera."
          : "No te la mandamos por correo y no podemos recuperarla: solo guardamos una huella cifrada. Si la pierdes, no sabremos cuál es tu petición; se borrará sola 30 días después de la carrera."}
      </p>
    </section>
  );
}
