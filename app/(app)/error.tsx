"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import {
  BotoneraDeEntrar,
  EnlaceDeTexto,
  MarcaDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  botonPrincipalDeEntrar,
} from "@/components/entrar/pantalla-de-entrar";
import { Button } from "@/components/ui/button";
import { esFalloDeCarga, mensajeDeError } from "@/lib/errores/mensaje-de-error";

/**
 * El error de una pantalla de la app. Con las piezas de Entrar (23-dic-2026),
 * en su forma de dentro de la app (`dentro`: la barra y la región principal
 * siguen siendo las de la app): la marca, qué ha pasado en una frase y
 * «Reintentar». Lo que hace cada botón no ha cambiado.
 */
export default function ErrorBoundary({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  /** Vuelve a pedir y a pintar la pantalla. Desde Next 16.3 se llama `retry` (en la 16.2, `unstable_retry`). */
  retry: () => void;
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
    <PantallaDeEntrar dentro>
      <MarcaDeEntrar />
      <TituloDeEntrar titulo="Algo ha fallado">{mensajeDeError(error)}</TituloDeEntrar>
      <BotoneraDeEntrar>
        <Button
          variant="oro"
          size="lg"
          className={botonPrincipalDeEntrar}
          onClick={() => (cargaCortada ? window.location.reload() : retry())}
        >
          {cargaCortada ? "Recargar" : "Reintentar"}
        </Button>
        <EnlaceDeTexto href={`/ajustes/mejora?tipo=fallo&desde=${encodeURIComponent(ruta ?? "/")}`}>
          Contar qué ha pasado
        </EnlaceDeTexto>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
