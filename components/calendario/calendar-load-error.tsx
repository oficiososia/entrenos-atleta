"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RotateCcw, WifiOff } from "lucide-react";

import styles from "./calendario.module.css";

/**
 * La carga del mes ha FALLADO. No es lo mismo que un mes sin entrenos.
 *
 * Es el error más caro que ha tenido este proyecto: cuando una consulta se
 * caía, la pantalla se pintaba vacía y el atleta leía «tu coach no ha
 * programado nada» — es decir, el fallo se disfrazaba del peor mensaje
 * posible. `fetchCalendarMonthOrThrow` ya distingue las dos cosas en la capa
 * de datos (commit dbb9476); esto es su cara visible en el calendario, gemela
 * de `HoyLoadError`:
 *
 *   · mes vacío  →  la rejilla ENTERA se sigue pintando, con una nota discreta
 *   · error      →  esta tarjeta de borde rojo, SIN rejilla, y un reintento
 *
 * El reintento usa `router.refresh()`: vuelve a pedir el árbol de servidor sin
 * recargar la app ni perder el shell.
 */
export function CalendarLoadError({
  detail,
  monthLabel,
}: {
  detail?: string;
  monthLabel: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  useEffect(() => {
    if (detail) console.error("[calendario] carga fallida:", detail);
  }, [detail]);

  return (
    <section className={`vidrio ${styles.loadError}`} role="alert">
      <span className={styles.loadErrorIcon}>
        <WifiOff className="size-6" aria-hidden />
      </span>
      <span className={styles.loadErrorTitle}>
        No hemos podido cargar {monthLabel}
      </span>
      <span className={styles.loadErrorText}>
        Esto es un fallo de carga, no un mes vacío: tus entrenos siguen ahí.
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
        <Link href="/" className={`pulsable ${styles.secondary}`}>
          Ir a Hoy
        </Link>
      </div>
    </section>
  );
}
