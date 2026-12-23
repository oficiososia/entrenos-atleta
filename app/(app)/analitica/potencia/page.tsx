import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { Revelado } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { Detalle } from "@/components/analitica/portada";
import { AvisoDeCurvas, CurvasAlDia } from "@/components/analitica/aviso-de-curvas";
import { CifrasTecnicas, type CifraTecnica } from "@/components/analitica/cifras-tecnicas";
import { GraficaDeCurva, type PuntoPintado } from "@/components/analitica/grafica-de-curva";
import { CurvaEsqueleto } from "@/components/analitica/esqueletos-de-detalle";
import { curvaDePotencia, type PuntoDeCurva } from "@/components/analitica/curvas";
import { fmtDuracion } from "@/components/analitica/formatos";
import { leerCurvas } from "@/components/analitica/lecturas";
import { fitPowerDurationModel } from "@/lib/actividades/power-duration";
import { formatNumber } from "@/lib/format";
import s from "@/components/analitica/analitica.module.css";

export const metadata: Metadata = { title: "Potencia en bici" };

/** Las duraciones del eje y de la tira de cifras. */
const DURACIONES = [5, 60, 300, 1200, 3600];

export default function PotenciaPage() {
  return (
    <Detalle id="potencia">
      <Revelado fallback={<CurvaEsqueleto de="potencia" />}>
        <Potencia />
      </Revelado>
    </Detalle>
  );
}

const pintar = (ps: readonly PuntoDeCurva[]): PuntoPintado[] =>
  ps.map((p) => ({ ...p, enX: fmtDuracion(p.x), valor: `${Math.round(p.y)} W` }));

async function Potencia() {
  const { lectura, vigentes } = await leerCurvas();
  if (!lectura.ok) return <AvisoDeCurvas lectura={lectura} />;

  // El modelo y la curva principal: los últimos 90 días (`lectura.modelo`).
  const reciente = curvaDePotencia(lectura.modelo);
  const historico = curvaDePotencia(lectura.porPeriodo.todo.potencia);
  if (reciente.length === 0 && historico.length === 0) {
    return (
      <div className={s.detalle}>
        <CurvasAlDia lectura={lectura} />
        <div className={s.tarjeta}>
          <span className={s.icono} style={{ "--c": "var(--ico-potencia)" } as CSSProperties} aria-hidden>
            <Icon name="potencia" />
          </span>
          <p className={s.vacio}>
            <b>Sin potenciómetro en la bici</b>
            {lectura.porPeriodo.todo.potencia.salidas > 0
              ? "Tus salidas en bici no traen vatios. Cuando registres alguna con potenciómetro, aquí verás tu curva de potencia y tu potencia crítica."
              : "Aún no hay salidas en bici con vatios. Cuando registres alguna con potenciómetro, aquí verás tu curva de potencia y tu potencia crítica."}
          </p>
        </div>
      </div>
    );
  }

  const hay90 = reciente.length >= 2;
  const principal = hay90 ? reciente : historico;
  const modelo = lectura.modelo.conPotencia > 0 ? fitPowerDurationModel(lectura.modelo.puntos) : null;
  const de20 = principal.find((p) => p.x === 1200);
  const tira = DURACIONES.flatMap((d) => {
    const p = principal.find((x) => x.x === d);
    return p ? [{ nombre: fmtDuracion(d), valor: Math.round(p.y) }] : [];
  });

  const cifras: CifraTecnica[] = modelo
    ? [
        {
          nombre: "Potencia crítica · CP",
          valor: `${Math.round(modelo.cp)} W`,
          que: "El esfuerzo más alto que aguantas sin vaciarte deprisa. Sale de tus mejores esfuerzos de entre 2 y 20 minutos.",
        },
        {
          nombre: "Reserva · W′",
          valor: `${formatNumber(modelo.wPrime / 1000, 1)} kJ`,
          que: "Lo que gastas cada vez que vas por encima de tu potencia crítica, y recuperas al bajar.",
        },
        {
          nombre: "FTP del modelo · mFTP",
          valor: `${Math.round(modelo.mFtp)} W`,
          que: "El FTP que estima el modelo: el 95 % de tu potencia crítica.",
        },
        {
          nombre: "Ajuste · R²",
          valor: formatNumber(modelo.r2, 2),
          que: `Lo bien que el modelo sigue tus esfuerzos, de 0 a 1. Calculado con ${modelo.pointsUsed} puntos de tu curva.`,
        },
        ...(vigentes?.ftpWatts
          ? [
              {
                nombre: "FTP de tus zonas",
                valor: `${Math.round(vigentes.ftpWatts)} W`,
                que: "El que usan hoy tus zonas de entrenamiento.",
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className={s.detalle}>
      <CurvasAlDia lectura={lectura} />
      <div className={s.tarjeta}>
        {modelo ? (
          <>
            <p className={s.cifra}>
              <b>{Math.round(modelo.cp)} W</b>
              <span>potencia crítica</span>
            </p>
            <p className={s.frase}>Lo que puedes sostener unos 40-60 min.</p>
            <CifrasTecnicas cifras={cifras} />
          </>
        ) : (
          <>
            <p className={s.cifra}>
              {de20 ? (
                <>
                  <b>{Math.round(de20.y)} W</b>
                  <span>tu mejor 20 min</span>
                </>
              ) : (
                <b className={s.cifraCorta}>Aún sin modelo</b>
              )}
            </p>
            <p className={s.frase}>
              {de20 ? "Aún sin modelo. " : ""}Hacen falta esfuerzos a tope de entre 2 y 20 minutos para estimar tu
              potencia crítica.
            </p>
          </>
        )}
      </div>

      {principal.length >= 2 ? (
        <div className={s.tarjeta}>
          <h2 className={s.subtitulo}>Tu curva de potencia</h2>
          <GraficaDeCurva
            puntos={pintar(principal)}
            contexto={hay90 && historico.length >= 2 ? pintar(historico) : null}
            nombre={hay90 ? "Últimos 90 días" : "Mejor histórico"}
            nombreDeContexto="Mejor histórico"
            color="var(--vol-ciclismo)"
            queEsX="Duración"
            porDefecto={300}
            marcas={DURACIONES.map((d) => ({ x: d, texto: fmtDuracion(d) }))}
            unidad="vatios"
          />
          {tira.length > 0 ? (
            <ul className={s.tira} style={{ "--n": tira.length } as CSSProperties}>
              {tira.map((t) => (
                <li key={t.nombre}>
                  <b>{t.valor}</b>
                  <small>{t.nombre}</small>
                </li>
              ))}
            </ul>
          ) : null}
          <p className={s.pie}>
            Vatios máximos sostenidos en cada duración.{" "}
            {hay90
              ? `${lectura.modelo.conPotencia} ${lectura.modelo.conPotencia === 1 ? "salida" : "salidas"} con potencia en los últimos 90 días.`
              : "Sin salidas con potencia en los últimos 90 días."}
          </p>
        </div>
      ) : null}
    </div>
  );
}
