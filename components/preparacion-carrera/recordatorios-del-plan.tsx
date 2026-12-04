"use client";

import { CalendarPlus, Copy, ExternalLink, MessageCircle } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";

import { buttonClassName } from "@/components/ui/button-clases";
import { Icon } from "@/components/ui/icon";
import {
  abrirEnChrome,
  enlaceDeWhatsApp,
  lineaDeAbrirFuera,
  mensajeDeWhatsApp,
  navegadorDeApp,
  recordatorioIcs,
  type MotivoDeAbrirFuera,
  type NavegadorDeApp,
} from "@/lib/preparacion-carrera/recordatorios";
import { cn } from "@/lib/utils";

import g from "./guarda-esta-pagina.module.css";

/**
 * (55) LOS RECORDATORIOS del enlace personal mientras el plan se prepara o
 * espera su hora (`recordatorios.ts`): «Envíatelo por WhatsApp» (el primero: es
 * lo que más se usa), «Recuérdamelo» (un .ics hecho aquí, en el navegador) y,
 * si se abrió dentro de Instagram/Facebook/TikTok/WhatsApp, una línea para
 * abrirlo fuera. Desde el 4-dic salen también en «Estoy preparando…» (la
 * entrega al momento), arriba. Nada se guarda ni se cuenta. Lo pinta
 * `pagina-del-enlace-personal.tsx`; `AbreloFuera` y `useNavegadorDeApp` los
 * usan además el formulario (`formulario-publico.tsx`), «Guarda esta página» y
 * «Guardar en PDF» (`boton-imprimir.tsx`).
 */
const nada = () => () => {};
const agente = () => (typeof navigator === "undefined" ? null : navigator.userAgent);

/** El navegador de una app, en el cliente (en el servidor, null: lo que depende de él no se pinta hasta hidratar). */
export function useNavegadorDeApp(): NavegadorDeApp | null {
  const ua = useSyncExternalStore(nada, agente, () => null);
  return useMemo(() => navegadorDeApp(ua), [ua]);
}

/**
 * «Ábrelo en Safari/Chrome…»: Android abre Chrome; el iPhone copia el enlace (no
 * hay otra manera fiable). Fuera de un navegador de app, nada. Sin `enlace`, el
 * de esta página (el formulario). `motivo` elige la frase (`lineaDeAbrirFuera`).
 */
export function AbreloFuera({ enlace, motivo = "plan", className }: { enlace?: string; motivo?: MotivoDeAbrirFuera; className?: string }) {
  const n = useNavegadorDeApp();
  const [copiado, setCopiado] = useState(false);
  if (!n) return null;
  const url = enlace ?? window.location.href;
  const boton = buttonClassName({ variant: "outline", size: "sm", className: g.boton });
  return (
    <p className={cn("m-0 flex flex-wrap items-center gap-2 text-[length:var(--fs-4)] font-semibold", className)} data-dentro-de-app={n.app} data-abrir-fuera={motivo}>
      <span>{lineaDeAbrirFuera(n, motivo)}.</span>
      {n.sistema === "android" ? (
        <a href={abrirEnChrome(url)} className={boton}>
          <ExternalLink className="size-4" aria-hidden />
          Abrir en Chrome
        </a>
      ) : (
        <button
          type="button"
          className={boton}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopiado(true);
            } catch {
              setCopiado(false);
            }
          }}
        >
          {copiado ? <Icon name="hecho" className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copiado ? `Copiado: pégalo en ${n.sistema === "ios" ? "Safari" : "tu navegador"}` : "Copiar enlace"}
        </button>
      )}
    </p>
  );
}

/** Sin hora (la entrega al momento, «Estoy preparando…»), el recordatorio va a dentro de unos minutos. */
const MINUTOS_SIN_HORA = 10;

export function RecordatoriosDelPlan({ listoHacia = null, carrera, enlace }: { listoHacia?: string | null; carrera: string | null; enlace: string }) {
  function recuerdamelo() {
    const inicio = listoHacia ?? new Date(Date.now() + MINUTOS_SIN_HORA * 60_000).toISOString();
    const ics = recordatorioIcs({ inicio, carrera, enlace, uid: crypto.randomUUID() });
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
