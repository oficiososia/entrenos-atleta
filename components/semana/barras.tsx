import type { CSSProperties } from "react";

import { INICIALES } from "@/components/calendario/labels";
import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import type { DiaDeLaSemana } from "@/lib/athlete/resumen-semanal";
import { partesDeDuracion } from "@/lib/duracion";
import { cn } from "@/lib/utils";

import s from "./semana.module.css";

/**
 * LOS SIETE DÍAS: lo previsto, la pista neutra; lo hecho, la barra llena
 * encima. Una escala (el tiempo) y un solo color: aquí se compara, no se
 * identifica el deporte. Si se hizo más de lo previsto, una muesca en la barra
 * marca hasta dónde llegaba el plan (si el exceso le deja sitio).
 *
 * Se dibujan enteras de entrada (`data-trazo`, `graficas-en-reposo.spec.ts`);
 * que crezcan es un añadido de `EntradaDeTrazos`. Cada columna lleva
 * `data-barra` y todas comparten caja: es lo que pide la lupa común
 * (`useBarrasConLupa`) para engancharse sin tocar el dibujo.
 *
 * Decorativas: lo que dicen lo escribe quien las monta (el enlace de «Hoy», la
 * tabla de la pantalla).
 */
export function BarrasDeLaSemana({ dias, grande = false }: { dias: readonly DiaDeLaSemana[]; grande?: boolean }) {
  const max = Math.max(1, ...dias.flatMap((d) => [d.plan, d.hecho ?? 0]));
  const alto = (v: number) => `${(v / max) * 100}%`;
  return (
    <EntradaDeTrazos como="div" className={cn(s.dias, grande && s.grandes)} aria-hidden>
      {dias.map((d, i) => {
        const hecho = d.hecho ?? 0;
        return (
          <span key={d.iso} className={s.dia} data-barra data-hoy={d.esHoy || undefined}>
            {grande ? <span className={s.valor}>{hecho > 0 ? <Corta segundos={hecho} /> : null}</span> : null}
            <span className={s.pista}>
              {d.plan > 0 ? <i className={s.previsto} style={{ height: alto(d.plan) }} /> : null}
              {hecho > 0 ? <i className={s.hecho} data-trazo="barra" style={{ height: alto(hecho) }} /> : null}
              {d.plan > 0 && (hecho - d.plan) / max > (grande ? 0.05 : 0.12) ? <i className={s.muesca} style={{ "--y": alto(d.plan) } as CSSProperties} /> : null}
            </span>
            <span className={s.inicial}>{INICIALES[i]}</span>
          </span>
        );
      })}
    </EntradaDeTrazos>
  );
}

function Corta({ segundos }: { segundos: number }) {
  const p = partesDeDuracion(segundos, true);
  return (
    <>
      {p.valor}
      <em>{p.unidad}</em>
    </>
  );
}
