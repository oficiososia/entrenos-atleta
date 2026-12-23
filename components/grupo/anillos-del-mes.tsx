"use client";

import { useState, type CSSProperties } from "react";

import { HojaDeHistorial } from "@/components/grupo-social/metas-del-mes";
import type { ClaveMeta, FilaDeHistorial, FilaMetaMes } from "@/lib/grupo-social/metas-mes";
import type { MetaLeida } from "@/lib/grupo-social/pantalla";
import { anillosDelMes, pieDeSemana, type ClaveAnillo } from "@/lib/grupo-social/pulso";

import styles from "./pulso.module.css";

/**
 * LAS METAS DEL MES EN ANILLOS (la tarjeta Noche de la dirección B dentro de
 * la A): tres anillos concéntricos —bici fuera, carrera, nado dentro— con la
 * cifra de cada uno al lado y, en su pie, la semana del grupo. Sustituye a la
 * vez al anillo «Semana del grupo» de la A y a la tarjeta de metas de antes:
 * UNA sola tarjeta de meta, debajo de las personas.
 *
 * Los datos son los de `grupo_metas_mes` (hecho y objetivo por deporte) y
 * `grupo_meta_semana`. Sin objetivo, el anillo se mide con el mejor de los 3
 * meses anteriores (o el récord del grupo) y la tarjeta lo dice; sin nada de
 * eso, no se llena (no se inventa una meta). En un grupo pequeño solo se dice
 * si se llegó. Tocar un deporte abre su hoja de seis meses con «Tu parte»
 * (`HojaDeHistorial`). Los anillos se dibujan desde 0 al aparecer (quietos
 * con reduced-motion), con los extremos redondeados.
 */

const COLOR: Record<ClaveAnillo, string> = {
  ciclismo: "var(--bici)",
  carrera: "var(--carrera)",
  natacion: "var(--nado)",
};

const LADO = 136;
const GROSOR = 14;
const SEPARACION = 3;

export function AnillosDelMes({
  actual,
  historial,
  semana,
  hoy,
}: {
  actual: readonly FilaMetaMes[];
  historial: readonly FilaDeHistorial[];
  semana: MetaLeida | null;
  hoy: string;
}) {
  const [abierta, setAbierta] = useState<ClaveMeta | null>(null);
  const datos = anillosDelMes(actual, hoy, historial);
  const pie = pieDeSemana(semana);
  if (!datos && !pie) return null;

  return (
    <section className={styles.anillosBandeja} aria-labelledby="grupo-anillos">
      <div className={styles.anillosNucleo}>
        {datos ? (
          <>
            <h2 id="grupo-anillos" className={styles.anillosRotulo}>
              Metas de {datos.mes} · día {datos.dia} de {datos.dias}
            </h2>
            <p className={styles.anillosTitular}>{datos.titular}</p>
            <div className={styles.anillosCuerpo}>
              <svg className={styles.anillosSvg} viewBox={`0 0 ${LADO} ${LADO}`} aria-hidden>
                {datos.anillos.map((a, i) => {
                  const r = LADO / 2 - GROSOR / 2 - i * (GROSOR + SEPARACION);
                  const c = 2 * Math.PI * r;
                  return (
                    <g key={a.clave}>
                      <circle className={styles.anilloPista} cx={LADO / 2} cy={LADO / 2} r={r} strokeWidth={GROSOR} />
                      {a.fraccion > 0 ? (
                        <circle
                          className={styles.anilloTrazo}
                          cx={LADO / 2}
                          cy={LADO / 2}
                          r={r}
                          strokeWidth={GROSOR}
                          stroke={COLOR[a.clave]}
                          strokeDasharray={c}
                          strokeDashoffset={c * (1 - a.fraccion)}
                          style={{ "--longitud": `${c}` } as CSSProperties}
                        />
                      ) : null}
                    </g>
                  );
                })}
              </svg>
              <ul className={styles.anillosLista}>
                {datos.anillos.map((a) => (
                  <li key={a.clave}>
                    <button
                      type="button"
                      className={`pulsable ${styles.anilloFila}`}
                      onClick={() => setAbierta(a.clave)}
                      aria-label={`${a.texto}. Ver los últimos meses`}
                    >
                      <span className={styles.anilloNombre}>
                        <span className={styles.punto} style={{ "--punto": COLOR[a.clave] } as CSSProperties} />
                        {a.nombre}
                      </span>
                      {a.hecho != null ? (
                        <span className={styles.anilloCifra}>
                          <span className={styles.anilloHecho}>{a.hecho}</span>
                          <span className={styles.anilloPie}>{a.pie}</span>
                        </span>
                      ) : (
                        <span className={styles.anilloEstado}>{a.pie}</span>
                      )}
                      {a.nota ? <span className={styles.anilloVara}>{a.nota}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {datos.referencia ? <p className={styles.anillosNota}>{datos.referencia}</p> : null}
          </>
        ) : (
          <h2 id="grupo-anillos" className={styles.anillosRotulo}>
            Semana del grupo
          </h2>
        )}

        {pie ? (
          <p className={styles.anillosPie} aria-label={pie.texto}>
            <span aria-hidden>Semana del grupo</span>
            <span aria-hidden>
              {pie.valor ? <strong>{pie.valor}</strong> : null}
              {pie.valor ? " · " : ""}
              {pie.detalle}
            </span>
          </p>
        ) : null}
      </div>

      <HojaDeHistorial clave={abierta} historial={historial} actual={actual} hoy={hoy} onClose={() => setAbierta(null)} />
    </section>
  );
}

/** El hueco de la tarjeta mientras llegan las metas (la RPC más lenta de /grupo): misma caja, mismo Noche. */
export function EsqueletoDeAnillos() {
  return (
    <div className={styles.anillosBandeja} aria-hidden>
      <div className={`esqueleto ${styles.anillosEsqueleto}`} />
    </div>
  );
}
