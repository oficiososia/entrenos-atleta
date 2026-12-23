import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { Revelado } from "@/components/layout/transiciones";
import { Detalle } from "@/components/analitica/portada";
import { AvisoDeCurvas, CurvasAlDia } from "@/components/analitica/aviso-de-curvas";
import { GraficaDeCurva, type PuntoPintado } from "@/components/analitica/grafica-de-curva";
import { CurvaEsqueleto } from "@/components/analitica/esqueletos-de-detalle";
import { curvaDeRitmo, type PuntoDeCurva } from "@/components/analitica/curvas";
import { fechaConAno, fmtDistancia, fmtTiempo } from "@/components/analitica/formatos";
import { leerCurvas, leerPotenciaDeCarrera } from "@/components/analitica/lecturas";
import s from "@/components/analitica/analitica.module.css";

export const metadata: Metadata = { title: "Carrera" };

/** Las distancias de la tira de cifras y las del eje (21 km no cabe junto a 42). */
const DISTANCIAS = [1000, 5000, 10000, 21097, 42195];
const EJE = [400, 1000, 5000, 10000, 42195];
const corta = (m: number) => (m === 21097 ? "21 km" : m === 42195 ? "42 km" : fmtDistancia(m));

export default function CarreraPage() {
  return (
    <Detalle id="carrera">
      <Revelado fallback={<CurvaEsqueleto />}>
        <Carrera />
      </Revelado>
    </Detalle>
  );
}

const pintar = (ps: readonly PuntoDeCurva[]): PuntoPintado[] =>
  ps.map((p) => ({ ...p, enX: fmtDistancia(p.x), valor: `${fmtTiempo(p.y)}/km` }));

async function Carrera() {
  const [{ lectura }, potencia] = await Promise.all([leerCurvas(), leerPotenciaDeCarrera()]);
  if (!lectura.ok) return <AvisoDeCurvas lectura={lectura} />;

  const de90 = lectura.porPeriodo["90d"].ritmo;
  const deSiempre = lectura.porPeriodo.todo.ritmo;
  const reciente = curvaDeRitmo(de90);
  const historico = curvaDeRitmo(deSiempre);
  const hay90 = reciente.length >= 2;
  const curva = hay90 ? de90 : deSiempre;
  const principal = hay90 ? reciente : historico;

  if (historico.length === 0) {
    return (
      <div className={s.detalle}>
        <div className={s.tarjeta}>
          <p className={s.vacio}>
            <b>Aún sin ritmos</b>
            Aparecerán con tu primera carrera registrada con GPS.
          </p>
        </div>
        <CurvasAlDia lectura={lectura} />
      </div>
    );
  }

  // La cifra que se lee sin tocar nada: el 5 km, o la distancia más larga que haya.
  const con = curva.puntos.filter((p) => p.segundos != null && p.segundos > 0);
  const clave = con.find((p) => p.distancia_m === 5000) ?? con[con.length - 1];
  const tira = DISTANCIAS.flatMap((d) => {
    const p = con.find((x) => x.distancia_m === d);
    return p?.segundos ? [{ nombre: corta(d), valor: fmtTiempo(p.segundos) }] : [];
  });
  const cp = potencia.hasPower && potencia.model ? Math.round(potencia.model.cp) : null;

  return (
    <div className={s.detalle}>
      <div className={s.tarjeta}>
        <p className={s.cifra}>
          <b>{fmtTiempo((clave.segundos as number) / (clave.distancia_m / 1000))}</b>
          <span>/km en {fmtDistancia(clave.distancia_m)}</span>
        </p>
        <p className={s.frase}>
          Tu mejor {fmtDistancia(clave.distancia_m)} {hay90 ? "de los últimos 90 días" : "de siempre"}:{" "}
          {fmtTiempo(clave.segundos as number)}
          {clave.dia ? `, el ${fechaConAno(clave.dia)}` : ""}.
        </p>
      </div>

      {principal.length >= 2 ? (
        <div className={s.tarjeta}>
          <h2 className={s.subtitulo}>Tu curva de ritmo</h2>
          <GraficaDeCurva
            puntos={pintar(principal)}
            contexto={hay90 && historico.length >= 2 ? pintar(historico) : null}
            nombre={hay90 ? "Últimos 90 días" : "Mejor histórico"}
            nombreDeContexto="Mejor histórico"
            color="var(--vol-carrera)"
            queEsX="Distancia"
            porDefecto={5000}
            marcas={EJE.map((d) => ({ x: d, texto: corta(d) }))}
            unidad="ritmo"
            invertir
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
            Tu mejor ritmo en cada distancia; arriba, lo más rápido. {curva.conRitmo}{" "}
            {curva.conRitmo === 1 ? "carrera" : "carreras"} con ritmo {hay90 ? "en los últimos 90 días" : "en total"}.
          </p>
        </div>
      ) : null}

      {potencia.hasPower ? (
        <div className={s.tarjeta}>
          <h2 className={s.subtitulo}>Potencia de carrera</h2>
          {cp ? (
            <p className={s.cifra}>
              <b>{cp} W</b>
              <span>potencia crítica</span>
            </p>
          ) : null}
          <p className={s.frase}>
            {cp ? "Lo que puedes sostener corriendo unos 40–60 min. " : "Aún sin modelo de potencia. "}
            {potencia.activitiesWithPower} {potencia.activitiesWithPower === 1 ? "carrera" : "carreras"} con
            potenciómetro en los últimos 90 días.
          </p>
        </div>
      ) : null}
      <CurvasAlDia lectura={lectura} />
    </div>
  );
}
