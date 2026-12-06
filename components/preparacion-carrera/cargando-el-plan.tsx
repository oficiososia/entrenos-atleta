"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import s from "./cargando-el-plan.module.css";

/** A partir de cuántos segundos desde la petición se dice que tarda más de lo normal (en producción llega en 24-47 s). */
export const TARDA_MAS_DE_LO_NORMAL_S = 180;

/**
 * (6-dic, el dueño: «la gente se irá») EL BANNER DE CARGA del enlace personal
 * mientras el plan se prepara solo (`t.preparando`, 52): que se vea que algo
 * pasa, cuánto suele tardar y que la página se actualiza sola
 * (`RecargarMientrasSePrepara`). Pasados `TARDA_MAS_DE_LO_NORMAL_S` desde la
 * petición, lo dice y recuerda que el enlace sirve para volver. Ningún texto
 * habla de revisión (regla de la casa, VALIDACION-DATOS §14). La barra no se
 * mueve con «reducir movimiento»; el giro es el `animate-spin` común. Lo pinta `pagina-del-enlace-personal.tsx`.
 */
export function CargandoElPlan({ pedidaAt }: { pedidaAt: string | null }) {
  const desde = pedidaAt ? Date.parse(pedidaAt) : NaN;
  const [tarda, setTarda] = useState(false);
  useEffect(() => {
    if (!Number.isFinite(desde)) return;
    const falta = Math.max(desde + TARDA_MAS_DE_LO_NORMAL_S * 1000 - Date.now(), 0);
    const t = window.setTimeout(() => setTarda(true), falta);
    return () => window.clearTimeout(t);
  }, [desde]);
  return (
    <div className={s.banda} role="status" aria-live="polite" data-cargando-el-plan>
      <Loader2 aria-hidden="true" className={`animate-spin ${s.icono}`} />
      <div className={s.texto}>
        <p className={s.titulo}>{tarda ? "Está tardando más de lo normal" : "Suele tardar menos de un minuto"}</p>
        <p className={s.detalle}>
          {tarda ? "Esta página sigue actualizándose sola. Si la cierras, vuelve con tu enlace: tu plan aparecerá en ella." : "Esta página se actualiza sola en cuanto esté: no hace falta recargar."}
        </p>
        <div className={s.barra} aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
