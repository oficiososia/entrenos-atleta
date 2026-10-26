"use client";

/**
 * Al abrir «Hoy», en segundo plano: le pide a la app del entrenador lo que el
 * atleta ha entrenado estos días (`traerMisActividades`) y, si entra algo
 * nuevo, refresca la pantalla: el entreno de hoy pasa solo a hecho, con sus
 * datos. No pinta nada; el límite (cada 15 minutos) lo pone el servidor.
 */

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { traerMisActividades } from "@/lib/intervals-icu/traer-al-momento-actions";
import { hayNuevas } from "@/lib/intervals-icu/traer-al-momento";

export function TraerAlAbrir() {
  const router = useRouter();
  const pedida = useRef(false);

  useEffect(() => {
    // Una vez por montaje (el modo estricto lo monta dos veces en desarrollo).
    if (pedida.current) return;
    pedida.current = true;
    traerMisActividades(false)
      .then((r) => {
        if (hayNuevas(r)) router.refresh();
      })
      .catch(() => {
        // En segundo plano: un fallo de red no se le enseña; el cron sigue.
      });
  }, [router]);

  return null;
}
