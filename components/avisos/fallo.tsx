"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, WifiOff } from "lucide-react";

import { MarcoDeAvisos } from "./marco";
import s from "./avisos.module.css";

/**
 * «Avisos» cuando no ha contestado nada: se dice que es un fallo de carga (no
 * que no haya avisos) y se ofrece volver a pedirlos. «Reintentar» vuelve a
 * pedir el árbol del servidor (`router.refresh()`), sin recargar la app.
 */
export function AvisosFallo() {
  const router = useRouter();
  const [pidiendo, pedir] = useTransition();
  return (
    <MarcoDeAvisos subtitulo="No disponibles ahora">
      <div className={s.vacio} role="alert">
        <span className={s.vacioIcono} data-fallo aria-hidden>
          <WifiOff />
        </span>
        <h2>No se han podido cargar tus avisos</h2>
        <p>Comprueba la conexión y vuelve a intentarlo.</p>
        <button
          type="button"
          className={`pulsable ${s.reintentar}`}
          onClick={() => pedir(() => router.refresh())}
          disabled={pidiendo}
        >
          <RotateCcw aria-hidden />
          {pidiendo ? "Reintentando…" : "Reintentar"}
        </button>
      </div>
    </MarcoDeAvisos>
  );
}
