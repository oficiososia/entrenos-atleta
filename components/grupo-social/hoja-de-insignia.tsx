"use client";

import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { detalleDeInsignia } from "@/components/insignias/catalogo";
import { Insignia } from "@/components/insignias/insignia";
import { METALES } from "@/components/insignias/materiales";
import { Sheet } from "@/components/ui/sheet";
import { escaleraDeInsignia, NOMBRE_DE_NIVEL, type ClaveInsignia } from "@/lib/grupo-social/insignias";
import { esRecienGanada, type InsigniaEnVitrina, type ProximaInsignia } from "@/lib/grupo-social/vitrina";

import styles from "./grupo.module.css";

/**
 * LA HOJA DE UNA INSIGNIA de «Mis insignias» (`vitrina.tsx`): el pin a
 * 200 px, su nombre y qué es; de una próxima, cuánto le falta, con la barra en
 * `--meta`, y su ESCALERA (los cinco niveles, cobre a aurora: en cuál está o a
 * cuál va, `escaleraDeInsignia`). Si es recién ganada (`esRecienGanada`), con el desbloqueo: la
 * celebración de ganar una insignia, uno de los dos momentos que celebra Nexo.
 * La monta `hojas-del-grupo.tsx`, fuera del cielo.
 */

export type InsigniaElegida =
  { tipo: "ganada"; i: InsigniaEnVitrina; enCamino: boolean } | { tipo: "proxima"; p: ProximaInsignia };

/** La hoja de una insignia: el pin a 200 px, su nombre y qué es (o cuánto falta). */
export function HojaDeInsignia({ elegida: e, onClose }: { elegida: InsigniaElegida | null; onClose: () => void }) {
  // Al cerrar, `<Sheet>` deja quieto lo último que se vio mientras sale.
  return (
    <Sheet open={e !== null} onClose={onClose} label={e ? tituloDe(e) : "Insignia"}>
      {e ? (
        <div className={styles.hojaInsignia}>
          {e.tipo === "ganada" ? (
            <>
              <Insignia
                clave={e.i.clave}
                detalle={detalleDeInsignia(e.i.clave, e.i.periodo)}
                tamano="200"
                veces={e.i.veces}
                nombre={e.i.titulo}
                desbloqueo={esRecienGanada(e.i)}
              />
              <h2 className={styles.hojaTitulo}>{e.i.titulo}</h2>
              <p className={styles.hojaTexto}>{e.i.descripcion}</p>
              {e.enCamino ? (
                <p className={styles.hojaTexto}>
                  {e.i.entrega ? `Conseguida. Se suma a tu vitrina ${e.i.entrega[0]!.toLowerCase()}${e.i.entrega.slice(1)}` : "Conseguida. Se suma a tu vitrina esta noche."}
                </p>
              ) : e.i.veces > 1 ? (
                <p className={styles.hojaTexto}>La has ganado {e.i.veces} veces.</p>
              ) : null}
              <Escalera clave={e.i.clave} periodo={e.i.periodo} veces={e.i.veces} modo="ganada" />
            </>
          ) : (
            <>
              <Insignia
                clave={e.p.clave}
                detalle={detalleDeInsignia(e.p.clave, e.p.periodo)}
                tamano="200"
                estado="bloqueada"
                progreso={e.p.fraccion}
                nombre={e.p.titulo}
              />
              <h2 className={styles.hojaTitulo}>{e.p.titulo}</h2>
              <p className={styles.hojaTexto}>{e.p.progreso}</p>
              <div
                className={styles.barra}
                role="meter"
                aria-label={e.p.titulo}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(e.p.fraccion * 100)}
              >
                <EntradaDeTrazos como="span" className={styles.barraRelleno} style={{ width: `${Math.round(e.p.fraccion * 100)}%` }} />
              </div>
              <Escalera clave={e.p.clave} periodo={e.p.periodo} modo="proxima" />
            </>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}

const tituloDe = (e: InsigniaElegida) => (e.tipo === "ganada" ? e.i.titulo : e.p.titulo);

/**
 * Los cinco peldaños de la familia, cada uno con su metal: los alcanzados en
 * color, el de esta insignia (o al que va, si es una próxima) marcado, los que
 * faltan apagados. Sin escalera («La vuelta», «Mes récord»), nada.
 */
function Escalera({ clave, periodo, veces, modo }: { clave: ClaveInsignia; periodo: string; veces?: number; modo: "ganada" | "proxima" }) {
  const e = escaleraDeInsignia(clave, periodo, modo === "ganada" ? veces : 1);
  if (!e || (modo === "proxima" && /^(meta_mes|record_grupo)_/.test(clave))) return null;
  const n = e.peldanos.length;
  const rotulo =
    modo === "proxima"
      ? `Hacia el nivel ${NOMBRE_DE_NIVEL[e.nivel]} · ${e.indice + 1} de ${n}`
      : e.indice < 0
        ? `Nivel ${NOMBRE_DE_NIVEL[e.nivel]} · antes del primer peldaño`
        : `Nivel ${NOMBRE_DE_NIVEL[e.nivel]} · ${e.indice + 1} de ${n}`;
  return (
    <div className={styles.escalera}>
      <p className={styles.escaleraRotulo}>{rotulo}</p>
      <ol className={styles.escaleraPeldanos} aria-label="Niveles">
        {e.peldanos.map((pe, k) => {
          const estado = k < e.indice || (modo === "ganada" && k === e.indice) ? "hecho" : k === e.indice ? "siguiente" : "falta";
          const s = METALES[pe.nivel].s;
          return (
            <li
              key={pe.valor}
              className={styles.peldano}
              data-estado={estado}
              data-actual={k === e.indice ? "" : undefined}
              aria-current={k === e.indice ? "step" : undefined}
            >
              <span className={styles.peldanoMetal} aria-hidden style={{ background: `linear-gradient(150deg, ${s[0]}, ${s[2]} 55%, ${s[4]})` }} />
              <span className={styles.peldanoValor}>{pe.etiqueta}</span>
              <span className="sr-only">
                {`${NOMBRE_DE_NIVEL[pe.nivel]}${estado === "hecho" ? ", conseguido" : estado === "siguiente" ? ", el siguiente" : ""}`}
              </span>
            </li>
          );
        })}
      </ol>
      {modo === "ganada" && e.antigua ? (
        <p className={styles.escaleraNota}>Ganada con un umbral de antes: la conservas, y cuenta como este nivel.</p>
      ) : null}
    </div>
  );
}
