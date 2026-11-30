import type { FotoDePortada } from "@/lib/preparacion-carrera/foto-de-portada";
import { cn } from "@/lib/utils";

import s from "./portada-publica.module.css";

/**
 * LA PORTADA de la página pública de «Preparar carrera» (`app/preparar/[carrera]`):
 * la foto del SITIO de la carrera —la misma de la portada de su guía
 * (`foto-de-portada.ts`)— con su crédito (lo pide la licencia), la carrera, su
 * fecha y su ciudad, y lo que trae el plan. Sin foto, el cielo de Amanecer.
 * La foto es decorativa: el texto de la portada ya lo dice todo.
 */
export function PortadaPublica({
  carrera,
  distancia,
  meta,
  entrenador,
  foto,
}: {
  carrera: string;
  /** «Maratón», «70.3»… tal cual lo anuncia la organización; null si no consta. */
  distancia: string | null;
  /** «7 dic 2026 · Valencia». */
  meta: string;
  entrenador: string;
  foto: FotoDePortada | null;
}) {
  return (
    <header className={cn(s.portada, !foto && s.sinFoto)} style={foto ? { backgroundImage: `url("${foto.src}")` } : undefined}>
      <div className={s.velo} aria-hidden="true" />
      <div className={s.arriba}>
        <span className={s.sello}>Plan de carrera</span>
        {distancia ? <span className={s.distancia}>{distancia}</span> : null}
      </div>
      <h1 className={s.titulo}>{carrera}</h1>
      <p className={s.meta}>{meta}</p>
      <p className={s.entradilla}>Tu plan para el día de la carrera, gratis y sin cuenta. Lo prepara y lo revisa {entrenador}.</p>
      <ul className={s.claves} aria-label="Lo que trae">
        <li>Comer y beber</li>
        <li>Ritmo</li>
        <li>Avituallamientos</li>
        <li>Los días previos</li>
      </ul>
      {foto ? (
        <p className={s.credito}>
          Foto: <a href={foto.origen_url}>{foto.autor}</a>, {foto.licencia_url ? <a href={foto.licencia_url}>{foto.licencia}</a> : foto.licencia}
        </p>
      ) : null}
    </header>
  );
}
