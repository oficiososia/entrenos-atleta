"use client";

import { usePathname } from "next/navigation";
import { Activity, CheckCircle2 } from "lucide-react";

import { rutaConPuerta } from "@/lib/pwa/plataforma";
import { ATRIBUTO_SIN_PUERTA, CLAVE_EN_NAVEGADOR } from "@/lib/pwa/puerta";

import { FormaDeInstalar, useInstalacion } from "./instalar";

/**
 * LA PUERTA DE INSTALAR: abierta la app en el navegador, lo primero que ve el
 * atleta es instalarla. Cubre la pantalla; debajo sigue la página que abrió
 * (el alta, el login…), que es la que verá al pulsar «Seguir en el navegador».
 *
 * Quién la enseña y quién la esconde, para que no parpadee: se pinta en el
 * servidor SIEMPRE y la muestra el CSS solo en `display-mode: browser`
 * (`.puerta-instalar` en `app/globals.css`); la esconde `data-sin-puerta` en
 * el `<html>` (ver `lib/pwa/puerta.ts`). Solo en producción, como el service
 * worker: en desarrollo taparía la app y los e2e.
 *
 * El enlace del alta sobrevive a la instalación porque el manifiesto de esa
 * página arranca en ella (`app/alta/[codigo]/manifest.webmanifest/route.ts`).
 */
export function PuertaDeInstalar() {
  const pathname = usePathname();
  const { estado, plataforma, puedeInstalar, instalar } = useInstalacion();

  if (process.env.NODE_ENV !== "production" || !rutaConPuerta(pathname)) return null;
  if (estado === "instalada") return null;

  const seguirEnNavegador = () => {
    try {
      localStorage.setItem(CLAVE_EN_NAVEGADOR, "1");
    } catch {
      /* sin almacenamiento: se esconde solo esta vez */
    }
    document.documentElement.setAttribute(ATRIBUTO_SIN_PUERTA, "");
  };

  return (
    <div
      className="puerta-instalar fixed inset-0 z-[100] flex-col overflow-y-auto bg-[color:var(--color-bg)] text-[color:var(--color-fg)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="puerta-instalar-titulo"
    >
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))]">
        <div className="flex flex-1 flex-col justify-center gap-8">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-[color:var(--color-brand-solid)] text-white">
            <Activity className="size-8" aria-hidden />
          </span>

          {estado === "recien-instalada" ? (
            <div className="flex flex-col gap-3">
              <CheckCircle2 className="size-8 text-[color:var(--color-success)]" aria-hidden />
              <h1 id="puerta-instalar-titulo" className="text-2xl font-semibold tracking-tight">
                Instalada
              </h1>
              <p className="text-base text-[color:var(--color-fg-muted)]">Ábrela desde tu pantalla de inicio.</p>
            </div>
          ) : (
            <>
              <h1 id="puerta-instalar-titulo" className="text-2xl font-semibold tracking-tight">
                Instala la app
              </h1>
              {/* Hasta hidratar no se sabe la plataforma: se reserva el sitio. */}
              <div className="min-h-28">
                <FormaDeInstalar plataforma={plataforma} puedeInstalar={puedeInstalar} instalar={instalar} grande />
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={seguirEnNavegador}
          className="mt-8 inline-flex min-h-11 items-center justify-center self-center px-4 text-sm text-[color:var(--color-fg-subtle)] underline underline-offset-4"
        >
          Seguir en el navegador
        </button>
      </div>
    </div>
  );
}
