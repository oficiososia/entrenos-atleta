"use client";

/**
 * Al abrir «Hoy», en segundo plano: le pide a la app del entrenador lo que el
 * atleta ha entrenado estos días y, si entra algo nuevo, refresca la pantalla:
 * el entreno de hoy pasa solo a hecho, con sus datos. No pinta nada; el límite
 * (cada 15 minutos) lo pone el servidor.
 *
 * Por una ruta (`/api/actividades/traer`) y NUNCA como server action, que puede
 * tardar 25 s. Mientras una acción está en vuelo, el router de Next tiene una
 * transición suspendida, y React no hidrata los `<Suspense>` que falten (es
 * trabajo «idle») hasta que acaba: el contenido de «Hoy» se quedaba sin
 * hidratar (medido el 26-dic-2026: 5,9 s con el entrenador a 5 s, nunca con el
 * entrenador mudo). Y las acciones salen de una en una: «Marcar hecho» y el
 * feedback esperaban detrás. Es la misma función con la misma sesión.
 */

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { hayNuevas, leerRespuestaTraer, type RespuestaTraer } from "@/lib/intervals-icu/traer-al-momento";

/** La traída en segundo plano. Lo que no se entienda (o un 403) es `error`. */
export async function pedirTraida(fetchImpl: typeof fetch = fetch): Promise<RespuestaTraer> {
  const r = await fetchImpl("/api/actividades/traer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  return leerRespuestaTraer(r.status, await r.json().catch(() => null));
}

export function TraerAlAbrir() {
  const router = useRouter();
  const pedida = useRef(false);

  useEffect(() => {
    // Una vez por montaje (el modo estricto lo monta dos veces en desarrollo).
    if (pedida.current) return;
    pedida.current = true;
    pedirTraida()
      .then((r) => {
        // `refresh` vacía también lo guardado de las demás pantallas (Calendario, Actividades, Analítica).
        if (hayNuevas(r)) router.refresh();
      })
      .catch(() => {
        // En segundo plano: un fallo de red no se le enseña; el cron sigue.
      });
  }, [router]);

  return null;
}
