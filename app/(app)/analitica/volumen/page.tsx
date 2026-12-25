import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { Revelado } from "@/components/layout/transiciones";
import { Icon, type NombreIcono } from "@/components/ui/icon";
import { Detalle } from "@/components/analitica/portada";
import { BarrasDeVolumen, type SemanaPintada } from "@/components/analitica/barras-de-volumen";
import { VolumenEsqueleto } from "@/components/analitica/esqueletos-de-detalle";
import { fechaCorta, fechaLarga, fmtKm } from "@/components/analitica/formatos";
import { leerVolumen } from "@/components/analitica/lecturas";
import {
  DEPORTES_DE_VOLUMEN,
  NOMBRE_DE_DEPORTE,
  horasYMinutos,
  type DeporteDeVolumen,
} from "@/lib/actividades/volumen-semanal";
import s from "@/components/analitica/analitica.module.css";

export const metadata: Metadata = { title: "Volumen" };

const ICONO: Record<DeporteDeVolumen, NombreIcono> = {
  ciclismo: "ciclismo",
  natacion: "natacion",
  carrera: "carrera",
  otros: "fuerza",
};

export default function VolumenPage() {
  return (
    <Detalle id="volumen">
      <Revelado fallback={<VolumenEsqueleto />}>
        <Volumen />
      </Revelado>
    </Detalle>
  );
}

async function Volumen() {
  const v = await leerVolumen();
  if (!v.ok) {
    return (
      <div className={s.detalle}>
        <div className={s.tarjeta}>
          <p className={s.vacio}>
            <b>No se pudo leer tu volumen</b>
            Vuelve a entrar en un momento.
          </p>
        </div>
      </div>
    );
  }
  const { semanas, media, semanasDeLaMedia, estaSemana } = v.volumen;
  if (semanas.every((x) => x.total === 0)) {
    return (
      <div className={s.detalle}>
        <div className={s.tarjeta}>
          <p className={s.vacio}>
            <b>Aún no hay entrenos en estas 12 semanas</b>
            Cuando registres el primero, aquí verás tus horas semana a semana.
          </p>
        </div>
      </div>
    );
  }

  const esta = semanas[semanas.length - 1];
  const pintadas: SemanaPintada[] = semanas.map((x, i) => ({
    corta: fechaCorta(x.lunes),
    larga: i === semanas.length - 1 ? "Esta semana" : `Semana del ${fechaLarga(x.lunes)}`,
    total: x.total,
    totalTexto: horasYMinutos(x.total),
    tramos: DEPORTES_DE_VOLUMEN.map((d) => ({
      deporte: d,
      nombre: NOMBRE_DE_DEPORTE[d],
      color: `var(--vol-${d})`,
      segundos: x.segundos[d],
      texto: horasYMinutos(x.segundos[d]),
    })),
  }));

  return (
    <div className={s.detalle}>
      <div className={s.tarjeta}>
        <p className={s.cifra}>
          <b>{horasYMinutos(esta.total)}</b>
          <span>esta semana</span>
        </p>
        <p className={s.frase}>
          {media == null
            ? "Es tu primera semana con entrenos registrados."
            : semanasDeLaMedia === 1
              ? `La semana anterior hiciste ${horasYMinutos(media)}.`
              : `Tu media de las ${semanasDeLaMedia} semanas anteriores es ${horasYMinutos(media)}.${
                  Math.abs(esta.total - media) < 300
                    ? " Esta vas igual."
                    : ` Esta llevas ${horasYMinutos(Math.abs(esta.total - media))} ${esta.total > media ? "más" : "menos"}.`
                }`}
        </p>
      </div>

      <div className={s.tarjeta}>
        <h2 className={s.subtitulo}>Horas por semana</h2>
        <BarrasDeVolumen semanas={pintadas} media={media} mediaTexto={media != null ? horasYMinutos(media) : null} />
      </div>

      <h2 className={s.rotuloDeGrupo}>Esta semana, por deporte</h2>
      {estaSemana.length === 0 ? (
        <div className={s.tarjeta}>
          <p className={s.vacio}>Nada todavía esta semana.</p>
        </div>
      ) : (
        <ul className={s.grupo}>
          {estaSemana.map((d) => (
            <li key={d.deporte} className={s.dato} data-con-icono>
              <span className={s.icono} style={{ "--c": `var(--vol-${d.deporte})` } as CSSProperties} aria-hidden>
                <Icon name={ICONO[d.deporte]} />
              </span>
              <span className={s.datoTexto}>
                <b>{NOMBRE_DE_DEPORTE[d.deporte]}</b>
                <small>
                  {d.sesiones} {d.sesiones === 1 ? "sesión" : "sesiones"}
                  {d.metros > 0 ? `, ${fmtKm(d.metros)}` : ""}
                </small>
              </span>
              <span className={s.datoValor}>{horasYMinutos(d.segundos)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
