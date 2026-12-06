import { PROMESA_DEL_PLAN } from "@/lib/preparacion-carrera/compartir/textos";
import type { FotoDeLaGuia } from "@/lib/preparacion-carrera/fotos-de-la-guia";
import { cn } from "@/lib/utils";

import s from "./portada-publica.module.css";

/** «Borja Langarica Gines» → «Borja»: en primera persona se presenta por su nombre. */
const nombreDePila = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;

/**
 * LA PORTADA de la página pública de «Preparar carrera» (`app/preparar/[entrenador]/[carrera]`):
 * la foto del SITIO de la carrera —la misma de la portada de su guía
 * (`fotos-de-la-guia.ts`, `fotosDeLaCarrera(clave).portada`)— con su crédito (lo pide la licencia), la carrera, su
 * fecha y su ciudad, y lo que trae el plan. Sin foto, el cielo de Amanecer.
 * La foto es decorativa: el texto de la portada ya lo dice todo.
 */
export function PortadaPublica({
  carrera,
  distancia,
  meta,
  entrenador,
  foto,
  className,
}: {
  carrera: string;
  /** «Maratón», «70.3»… tal cual lo anuncia la organización; null si no consta. */
  distancia: string | null;
  /** «7 dic 2026 · Valencia». */
  meta: string;
  /** El nombre del entrenador de la dirección, de los datos (habla él, en primera persona). */
  entrenador: string;
  foto: FotoDeLaGuia | null;
  /** La página la coloca (en escritorio, fija a la izquierda del formulario). */
  className?: string;
}) {
  return (
    <header className={cn(s.portada, !foto && s.sinFoto, className)} style={foto ? { backgroundImage: `url("${foto.src}")` } : undefined}>
      <div className={s.velo} aria-hidden="true" />
      <div className={s.arriba}>
        <span className={s.sello}>Plan de carrera</span>
        {distancia ? <span className={s.distancia}>{distancia}</span> : null}
      </div>
      <h1 className={s.titulo}>{carrera}</h1>
      <p className={s.meta}>{meta}</p>
      <p className={s.entradilla}>
        Tu plan para el día de la carrera, gratis y sin cuenta. Soy {nombreDePila(entrenador)}: {PROMESA_DEL_PLAN}.
      </p>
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
