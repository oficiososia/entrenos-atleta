"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCcw } from "lucide-react";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { esFalloDeCarga, mensajeDeError } from "@/lib/errores/mensaje-de-error";

/**
 * El error de una pantalla de la app. Con el marco de entrada en su forma de
 * dentro de la app (`enLaApp`: el cielo de siempre, sin logo, arriba como
 * cualquier pantalla), sin dramatismo: el titular sobre el cielo y, en vidrio,
 * qué ha pasado y «Reintentar» en oro. Hasta el 2-nov era un círculo rojo con
 * una cruz, centrado en la ventana.
 */
export default function ErrorBoundary({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  /** Next 16.2+: reintenta re-renderizando el árbol. Sustituye a reset(). */
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", error);
    // Un trozo de código que no cargó (red cortada, despliegue nuevo): recargar
    // lo arregla. Una sola vez por minuto, para no entrar en bucle sin red.
    if (!esFalloDeCarga(error)) return;
    try {
      const clave = "nexo-recarga-por-fallo-de-carga";
      const ultima = Number(window.sessionStorage.getItem(clave) ?? 0);
      if (Date.now() - ultima < 60_000) return;
      window.sessionStorage.setItem(clave, String(Date.now()));
    } catch {
      return;
    }
    if (navigator.onLine) window.location.reload();
    else window.addEventListener("online", () => window.location.reload(), { once: true });
  }, [error]);

  const cargaCortada = esFalloDeCarga(error);
  // TEMPORAL («Mandar una mejora», QUITAR-SUGERENCIAS.md): contar el fallo con la pantalla ya puesta.
  const ruta = usePathname();

  return (
    <MarcoDeEntrada enLaApp>
      <TituloDeEntrada titulo="Algo ha fallado" />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">
          {mensajeDeError(error)}
        </p>
        <Button variant="oro" size="lg" className="w-full" onClick={() => (cargaCortada ? window.location.reload() : unstable_retry())}>
          <RotateCcw className="size-4" aria-hidden />
          {cargaCortada ? "Recargar" : "Reintentar"}
        </Button>
        <Link
          href={`/ajustes/mejora?tipo=fallo&desde=${encodeURIComponent(ruta ?? "/")}`}
          className="mx-auto inline-flex min-h-11 items-center px-2 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] underline underline-offset-4 pulsable"
        >
          Contar qué ha pasado
        </Link>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
