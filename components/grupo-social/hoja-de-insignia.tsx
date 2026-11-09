"use client";

import { detalleDeInsignia } from "@/components/insignias/catalogo";
import { Insignia } from "@/components/insignias/insignia";
import { Sheet } from "@/components/ui/sheet";
import { esRecienGanada, type InsigniaEnVitrina, type ProximaInsignia } from "@/lib/grupo-social/vitrina";

import styles from "./grupo.module.css";

/**
 * LA HOJA DE UNA INSIGNIA de «Mis insignias» (`vitrina.tsx`): el pin a
 * 200 px, su nombre y qué es; de una próxima, cuánto le falta, con la barra en
 * `--meta`. Si es recién ganada (`esRecienGanada`), con el desbloqueo: la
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
                <span className={styles.barraRelleno} style={{ width: `${Math.round(e.p.fraccion * 100)}%` }} />
              </div>
            </>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}

const tituloDe = (e: InsigniaElegida) => (e.tipo === "ganada" ? e.i.titulo : e.p.titulo);
