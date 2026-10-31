"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  LocateFixed,
  Moon,
  Sun,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import type { IconoDelTiempo, VistaDelTiempo } from "@/lib/meteo/tiempo-de-la-sesion";

import { tiempoDondeEstoy } from "./tiempo-actions";
import styles from "./tiempo.module.css";

/**
 * La tarjeta del tiempo de la sesión — UNA, la misma en «Hoy» y en el detalle
 * del día. Llega con la vista de la localidad guardada ya hecha en el servidor
 * (`tiempo-de-la-sesion.tsx`); aquí solo se pinta y, si el atleta toca «Usar
 * mi ubicación», se cambia por la de donde está (`tiempoDondeEstoy`).
 *
 * El GPS se pide SOLO al tocar: la localidad guardada es la de por defecto
 * (decisión del entrenador). Las coordenadas viajan redondeadas a 2 decimales
 * y en el cuerpo de la action, nunca en la URL.
 *
 * Este fichero no pide nada a Open-Meteo: la clave no sale del servidor.
 * La atribución (CC BY 4.0, obligatoria) va enlazada a open-meteo.com con el
 * texto de `ATRIBUCION_OPEN_METEO_ENLACE`, que llega del servidor por prop:
 * `open-meteo.ts` es `server-only` y no se importa aquí.
 */

const ICONO: Record<IconoDelTiempo, LucideIcon> = {
  sol: Sun,
  luna: Moon,
  "sol-nubes": CloudSun,
  "luna-nubes": CloudMoon,
  nubes: Cloud,
  niebla: CloudFog,
  llovizna: CloudDrizzle,
  lluvia: CloudRain,
  nieve: CloudSnow,
  tormenta: CloudLightning,
};

export function TarjetaDelTiempo({
  fecha,
  inicial,
  guardada,
  atribucion,
}: {
  fecha: string;
  /** La vista con la localidad guardada (o `sin-localidad`). */
  inicial: VistaDelTiempo;
  /** El nombre de la localidad guardada, para volver a ella. `null` = no hay. */
  guardada: string | null;
  /** `ATRIBUCION_OPEN_METEO_ENLACE`. */
  atribucion: string;
}) {
  const id = useId();
  const [gps, setGps] = useState<VistaDelTiempo | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [, empezar] = useTransition();
  const vista = gps ?? inicial;

  const usarMiUbicacion = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Este navegador no da tu ubicación");
      return;
    }
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        // 2 decimales ANTES de mandarla (la cuenta de `redondearCoordenada`,
        // que es server-only): más precisión no cambia el dato y cuesta privacidad.
        const lat = Math.round(p.coords.latitude * 100) / 100;
        const lon = Math.round(p.coords.longitude * 100) / 100;
        empezar(async () => {
          try {
            setGps(await tiempoDondeEstoy({ fecha, lat, lon }));
          } catch (e) {
            console.error("[meteo.tarjeta] tiempoDondeEstoy", e);
            setGps({ estado: "error" });
          } finally {
            setBuscando(false);
          }
        });
      },
      () => {
        setBuscando(false);
        toast.error("No se ha podido leer tu ubicación");
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  };

  return (
    <section aria-labelledby={id}>
      <div className={styles.cabeza}>
        <h2 id={id} className={styles.titulo}>
          El tiempo
        </h2>
        {gps && guardada ? (
          <button type="button" className={`pulsable ${styles.boton}`} onClick={() => setGps(null)}>
            Ver {guardada}
          </button>
        ) : (
          <button
            type="button"
            className={`pulsable ${styles.boton}`}
            onClick={usarMiUbicacion}
            aria-busy={buscando || undefined}
            disabled={buscando}
          >
            <LocateFixed className="size-3.5" aria-hidden />
            {buscando ? "Buscando…" : "Usar mi ubicación"}
          </button>
        )}
      </div>

      <div className={styles.caja}>
        {vista.estado === "sin-localidad" ? (
          <p className={styles.texto}>
            <Link href="/ajustes/tiempo">Guarda tu localidad</Link>
          </p>
        ) : vista.estado === "error" ? (
          <p role="alert" className={styles.texto}>
            No se ha podido cargar el tiempo.
          </p>
        ) : (
          <>
            <p className={styles.resumen}>{vista.resumen}</p>
            {vista.horas.length > 0 && (
              <ol className={styles.tira} aria-label="Hora a hora">
                {vista.horas.map((h) => {
                  const Icono = h.icono ? ICONO[h.icono] : null;
                  return (
                    <li
                      key={h.clave}
                      className={styles.hora}
                      data-seca={h.seca || undefined}
                      data-llueve={h.llueve || undefined}
                      aria-label={h.etiqueta}
                    >
                      <span className={styles.horaEtiqueta} aria-hidden>
                        {h.hora}
                      </span>
                      {Icono ? <Icono className={styles.icono} aria-hidden /> : <span className={styles.icono} />}
                      <span className={styles.lluvia} aria-hidden>
                        {h.lluvia}
                      </span>
                      <span className={styles.temperatura} aria-hidden>
                        {h.temperatura}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            {vista.viento && (
              <p className={styles.viento}>
                <Wind className="size-4 shrink-0" aria-hidden />
                {vista.viento}
              </p>
            )}
            <p className={styles.pie}>
              {vista.sitio.charAt(0).toUpperCase() + vista.sitio.slice(1)} ·{" "}
              <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
                {atribucion}
              </a>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
