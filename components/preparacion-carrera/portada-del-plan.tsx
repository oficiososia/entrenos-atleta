import { CalendarDays, Clock3, MapPin } from "lucide-react";
import type { ReactNode } from "react";

import { NexoLogo } from "@/components/brand/nexo-logo";
import { cifrasDelResumen } from "@/lib/preparacion-carrera/datos-clave-del-informe";
import { fotoDePortada } from "@/lib/preparacion-carrera/foto-de-portada";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import type { FotoDeLaCarrera, InformeDeCarrera } from "@/lib/preparacion-carrera/modelo";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";

import s from "./portada-del-plan.module.css";

/**
 * LA PORTADA DEL PLAN EN LA WEB (encargo del dueño, 4-dic: «tiene que ser mucho más atractivo, como
 * el PDF»): el lenguaje de la portada de la guía y de las imágenes para compartir. La foto del SITIO
 * de la carrera (la misma de la guía, `foto-de-portada.ts`, con su crédito, que lo pide la licencia)
 * bajo el velo Noche; sin foto, el cielo de Amanecer. Encima: «Plan de carrera» en la píldora de
 * latón, la carrera en 900, la fecha y la ciudad en su píldora, y la cifra protagonista: el tiempo
 * con su ritmo, los hidratos por hora y la hora de salida (`cifrasDelResumen`, las TRES del resumen del
 * papel, mejora 8: ninguna más).
 *
 * Solo pantalla y solo la vista web (`informe-web.tsx`): al imprimir no sale y el papel imprime su
 * cabecera de siempre. Antes de la cifra, la línea del descargo (TEXTOS §4.2: antes de cualquier
 * cifra); el descargo entero sigue en «Antes de usar», en el papel.
 */
export function PortadaDelPlan({ informe, entrenador, estado, acciones }: { informe: InformeDeCarrera; entrenador: string | null; estado?: ReactNode; acciones?: ReactNode }) {
  const carrera = informe.entradas.carrera as FotoDeLaCarrera | undefined;
  const plan = informe.cifras?.plan as PlanDelInforme | undefined;
  if (!carrera || !plan) return null;
  const foto = carrera.clave ? fotoDePortada(carrera.clave) : null;
  const resumen = cifrasDelResumen(informe);
  // Las TRES cifras del resumen (mejora 8): el tiempo con su ritmo, los hidratos por hora y la salida; ninguna más.
  const [tiempo, ...otras] = resumen?.grandes ?? [];
  const fecha = fmtFecha(carrera.fecha);
  return (
    <header className={foto ? s.portada : `${s.portada} ${s.sinFoto}`} style={foto ? { backgroundImage: `url("${foto.src}")` } : undefined} data-portada="">
      <div className={s.velo} aria-hidden="true" />
      <div className={s.arriba}>
        <span className={s.sello}>Plan de carrera</span>
        {carrera.distancia_oficial ? <span className={s.distancia}>{carrera.distancia_oficial}</span> : null}
      </div>
      <div className={s.abajo}>
        <p className={s.cuando}>
          <span>
            <CalendarDays aria-hidden="true" />
            {fecha}
          </span>
          {carrera.ciudad ? (
            <span>
              <MapPin aria-hidden="true" />
              {carrera.ciudad}
            </span>
          ) : null}
        </p>
        <h1 className={s.titulo}>{carrera.nombre}</h1>
        {entrenador ? <p className={s.con}>con {entrenador}</p> : null}
        <p className={s.descargo}>Pauta orientativa: no es consejo médico.</p>
        {tiempo ? (
          <dl className={s.cifras}>
            <div className={s.protagonista}>
              <dt>{tiempo.k}</dt>
              <dd>
                {tiempo.v}
                {tiempo.detalle ? <span className={s.detalle}>{tiempo.detalle}</span> : null}
              </dd>
            </div>
            {otras.map((d) => (
              <div key={d.k} className={s.secundaria}>
                <dt>{d.k}</dt>
                <dd>
                  {d.k.endsWith("salida") || d.k === "Salida" ? <Clock3 aria-hidden="true" /> : null}
                  {d.v}
                  {d.detalle ? <span>{d.detalle}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {estado || acciones ? (
          <div className={s.pie}>
            {estado ? <div className={s.estado}>{estado}</div> : null}
            {acciones ? <div className={s.acciones}>{acciones}</div> : null}
          </div>
        ) : null}
        <div className={s.firma}>
          {foto ? (
            <p className={s.credito}>
              Foto: <a href={foto.origen_url}>{foto.autor}</a>, {foto.licencia_url ? <a href={foto.licencia_url}>{foto.licencia}</a> : foto.licencia}
            </p>
          ) : (
            <span />
          )}
          <NexoLogo size={20} tone="invertido" />
        </div>
      </div>
    </header>
  );
}
