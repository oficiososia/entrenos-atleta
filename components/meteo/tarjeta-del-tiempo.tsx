import { Wind } from "lucide-react";

import type { VistaDelTiempo } from "@/lib/meteo/tiempo-de-la-sesion";

import { TiempoSinCargar } from "./aviso-del-tiempo";
import { PieDelTiempo } from "./pie-del-tiempo";
import { TiraPorHoras } from "./tira-por-horas";
import styles from "./tiempo.module.css";

/**
 * La tarjeta del tiempo de la sesión — UNA, la misma en «Hoy» y en el detalle
 * del día. Llega con la vista ya hecha en el servidor
 * (`tiempo-de-la-sesion.tsx`), de la localidad guardada o de donde está el
 * atleta si concedió «usar mi ubicación» en este dispositivo
 * (`lib/meteo/posicion-del-tiempo.ts`); aquí solo se pinta.
 *
 * Desde el 1-nov-2026 NO lleva «Usar mi ubicación» en la cabecera: el GPS es
 * un permiso que se concede una vez (la invitación o Ajustes), no un botón en
 * cada sesión. Sin hooks: vale en servidor y en cliente.
 *
 * La atribución (CC BY 4.0, obligatoria) llega por prop
 * (`ATRIBUCION_OPEN_METEO_ENLACE`; `open-meteo.ts` es `server-only`).
 */
export function TarjetaDelTiempo({
  inicial,
  atribucion,
}: {
  inicial: VistaDelTiempo;
  /** `ATRIBUCION_OPEN_METEO_ENLACE`. */
  atribucion: string;
}) {
  const vista = inicial;
  return (
    <section aria-labelledby="tiempo-de-la-sesion">
      <div className={styles.cabeza}>
        <h2 id="tiempo-de-la-sesion" className={styles.titulo}>
          El tiempo
        </h2>
      </div>

      {vista.estado === "error" ? (
        <TiempoSinCargar />
      ) : (
        <div className={`vidrio concentrica ${styles.caja}`}>
          <p className={styles.resumen}>{vista.resumen}</p>
          <TiraPorHoras horas={vista.horas} curva={vista.curva} marcasDeLuz={vista.marcasDeLuz} />
          {vista.viento && (
            <p className={styles.viento}>
              <Wind className="size-4 shrink-0" aria-hidden />
              {vista.viento}
            </p>
          )}
          <PieDelTiempo sitio={vista.sitio} atribucion={atribucion} />
        </div>
      )}
    </section>
  );
}
