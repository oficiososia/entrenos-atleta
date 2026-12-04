"use client";

import { CalendarPlus, Copy, ExternalLink, MessageCircle } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { buttonClassName } from "@/components/ui/button-clases";
import { Icon } from "@/components/ui/icon";
import { abrirEnChrome, recordatorioIcs, enlaceDeWhatsApp, lineaDeAbrirFuera, mensajeDeWhatsApp, navegadorDeApp, type NavegadorDeApp } from "@/lib/preparacion-carrera/recordatorios";
import { cn } from "@/lib/utils";

import g from "./guarda-esta-pagina.module.css";

/**
 * (55) LOS RECORDATORIOS del enlace personal mientras el plan espera su hora
 * (`recordatorios.ts`): «Envíatelo por WhatsApp» (el primero: es lo que más se
 * usa), «Recuérdamelo» (un .ics hecho aquí, en el navegador) y, si se abrió
 * dentro de Instagram/Facebook/TikTok, una línea para abrirlo fuera. Nada se
 * guarda ni se cuenta. Lo pinta `pagina-del-enlace-personal.tsx`.
 */
const nada = () => () => {};
const agente = () => (typeof navigator === "undefined" ? null : navigator.userAgent);

/** El navegador de una app, en el cliente (en el servidor, null: la línea no se pinta hasta hidratar). */
function useNavegadorDeApp(): NavegadorDeApp | null {
  const ua = useSyncExternalStore(nada, agente, () => null);
  return navegadorDeApp(ua);
}

/** «Ábrelo en Safari/Chrome para no perderlo»: Android abre Chrome; el iPhone copia el enlace (no hay otra manera fiable). */
export function AbreloFuera({ enlace, className }: { enlace: string; className?: string }) {
  const n = useNavegadorDeApp();
  const [copiado, setCopiado] = useState(false);
  if (!n) return null;
  const boton = buttonClassName({ variant: "outline", size: "sm", className: g.boton });
  return (
    <p className={cn("m-0 flex flex-wrap items-center gap-2 text-[length:var(--fs-4)] font-semibold", className)} data-dentro-de-app={n.app}>
      <span>{lineaDeAbrirFuera(n)}.</span>
      {n.sistema === "android" ? (
        <a href={abrirEnChrome(enlace)} className={boton}>
          <ExternalLink className="size-4" aria-hidden />
          Abrir en Chrome
        </a>
      ) : (
        <button
          type="button"
          className={boton}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(enlace);
              setCopiado(true);
            } catch {
              setCopiado(false);
            }
          }}
        >
          {copiado ? <Icon name="hecho" className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copiado ? "Copiado: pégalo en Safari" : "Copiar enlace"}
        </button>
      )}
    </p>
  );
}

export function RecordatoriosDelPlan({ listoHacia, carrera, enlace }: { listoHacia: string; carrera: string | null; enlace: string }) {
  function recuerdamelo() {
    const ics = recordatorioIcs({ inicio: listoHacia, carrera, enlace, uid: crypto.randomUUID() });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "mi-plan-de-carrera.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return (
    <section aria-label="Para no perderlo" className="grid gap-3" data-recordatorios>
      <AbreloFuera enlace={enlace} />
      <div className="flex flex-wrap gap-2">
        <a href={enlaceDeWhatsApp(mensajeDeWhatsApp(carrera, enlace))} target="_blank" rel="noopener noreferrer" className={buttonClassName({ variant: "oro", size: "lg" })}>
          <MessageCircle className="size-5" aria-hidden />
          Envíatelo por WhatsApp
        </a>
        <button type="button" onClick={recuerdamelo} className={buttonClassName({ variant: "outline", size: "lg" })}>
          <CalendarPlus className="size-5" aria-hidden />
          Recuérdamelo
        </button>
      </div>
    </section>
  );
}
