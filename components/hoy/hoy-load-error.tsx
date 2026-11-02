"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RotateCcw, WifiOff } from "lucide-react";

import styles from "./hoy.module.css";

/**
 * La carga ha FALLADO. No es lo mismo que no tener entrenos.
 *
 * Este estado no existía: cuando una consulta se caía, la pantalla se pintaba
 * vacía y el atleta leía «tu coach no te ha asignado nada». Es decir, el error
 * se disfrazaba del peor mensaje posible — el que dice que tu entrenador no ha
 * hecho su trabajo. Esa clase de bug es la que más ha costado en este
 * proyecto, así que aquí se separa de forma inequívoca:
 *
 *   · vacío     → borde discontinuo, tinta apagada, «Aún no tienes entrenos»
 *   · plan más  → icono de calendario, la FECHA de arranque y un enlace al plan
 *   · error     → borde rojo, «no hemos podido cargar», y un botón de reintento
 *
 * El reintento usa `router.refresh()`: vuelve a pedir el árbol de servidor sin
 * recargar la app entera ni perder el shell.
 */
export function HoyLoadError({ detail }: { detail?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  useEffect(() => {
    if (detail) console.error("[hoy] carga fallida:", detail);
  }, [detail]);

  return (
    <section className={`vidrio ${styles.loadError}`} role="alert">
      <span className={styles.loadErrorIcon}>
        <WifiOff className="size-6" aria-hidden />
      </span>
      <span className={styles.loadErrorTitle}>
        No hemos podido cargar tus entrenos
      </span>
      <span className={styles.loadErrorText}>
        Esto es un fallo de carga, no un plan vacío: tus entrenos siguen ahí.
        Comprueba la conexión y vuelve a intentarlo.
      </span>
      {detail && <span className={styles.loadErrorDetail}>{detail}</span>}
      <div className={styles.loadErrorActions}>
        <button
          type="button"
          className={`pulsable ${styles.retry}`}
          onClick={() => start(() => router.refresh())}
          disabled={pending}
        >
          <RotateCcw className="size-4" aria-hidden />
          {pending ? "Reintentando…" : "Reintentar"}
        </button>
        <Link href="/calendario" className={`pulsable ${styles.secondary}`}>
          Ver el calendario
        </Link>
      </div>
    </section>
  );
}
