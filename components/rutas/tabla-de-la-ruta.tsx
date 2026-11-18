import { ArrowUp } from "lucide-react";

import type { SalidaPorLaRuta } from "@/lib/meteo/salida-en-ruta";
import type { FilaDeRuta } from "@/lib/meteo/tiempo-en-ruta";
import { kmDe } from "@/lib/rutas/mis-rutas";
import { IconoDelTiempoColor } from "@/components/meteo/icono-del-tiempo";

import styles from "./mis-rutas.module.css";

/**
 * LA TABLA DE UNA RUTA, tramo a tramo (`/rutas/[id]`): una fila por tramo de
 * ~media hora (`pasoPorLaRuta`) con la hora a la que entras, sus km, el cielo
 * y la temperatura, la lluvia y el viento respecto a tu marcha (flecha hacia
 * donde empuja: arriba = a tu espalda; y de cara, a favor o de costado), y
 * encima la fila del total. Todo llega hecho de `analizarSalida`
 * (`lib/meteo/salida-en-ruta.ts`); aquí solo se pinta. Sin hooks.
 *
 * Una tabla de verdad (`<table>` con cabeceras de fila y de columna), cada
 * fila con su `aria-label` completo.
 */
export function TablaDeLaRuta({ salida, titulo }: { salida: SalidaPorLaRuta; titulo: string }) {
  const { resumen, filas, paso } = salida;
  return (
    <div className={`vidrio concentrica ${styles.marco}`}>
      <table className={styles.tabla}>
        <caption className="sr-only">{titulo}</caption>
        <thead>
          <tr>
            <th scope="col">Hora</th>
            <th scope="col">Km</th>
            <th scope="col">Cielo</th>
            <th scope="col">Lluvia</th>
            <th scope="col">Viento</th>
          </tr>
        </thead>
        <tbody>
          <tr className={styles.resumen}>
            <th scope="row">{filas[0]?.hora ?? "—"}</th>
            <td>{kmDe(paso.largoM).replace(" km", "")}</td>
            <td>{resumen.temperaturas ?? <span className={styles.nada}>—</span>}</td>
            <td className={resumen.lluvia && resumen.lluvia !== "Seco" ? styles.lluvia : undefined}>
              {resumen.lluvia ?? <span className={styles.nada}>—</span>}
            </td>
            <td>
              {resumen.deCara ? (
                <span className={styles.viento} data-tipo="de-cara">
                  {resumen.deCara}
                </span>
              ) : (
                <span className={styles.nada}>—</span>
              )}
            </td>
          </tr>
          {filas.map((f) => (
            <Fila key={f.clave} f={f} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Fila({ f }: { f: FilaDeRuta }) {
  return (
    <tr data-seca={f.seca || undefined} data-llueve={f.llueve || undefined} aria-label={f.etiqueta}>
      <th scope="row">{f.hora}</th>
      <td className={styles.km}>
        {f.desdeKm}–{f.hastaKm}
        {f.subidaM >= 20 && <span className={styles.sub}>↑{f.subidaM} m</span>}
      </td>
      {f.sinPrevision ? (
        <td colSpan={3} className={styles.nada}>
          Sin previsión
        </td>
      ) : (
        <>
          <td>
            <span className={styles.cielo}>
              <IconoDelTiempoColor icono={f.icono} className={styles.icono} />
              <span className={f.calor ? styles.calor : undefined}>{f.temperatura}</span>
            </span>
            {f.calor && <span className={styles.sub}>WBGT {f.calor.wbgt}</span>}
          </td>
          <td>
            {f.llueve ? (
              <span className={styles.lluvia}>
                {f.lluviaPct ?? "Sí"}
                {f.lluviaMm && <span className={styles.sub}>{f.lluviaMm}</span>}
              </span>
            ) : (
              <span className={styles.seco}>{f.seca ? "Seco" : "—"}</span>
            )}
          </td>
          <td>
            {f.viento && (
              <span className={styles.viento} data-tipo={f.viento.tipo}>
                {f.viento.flechaRelativa != null && (
                  <ArrowUp
                    className={styles.flecha}
                    style={{ transform: `rotate(${Math.round(f.viento.flechaRelativa)}deg)` }}
                    aria-hidden
                  />
                )}
                {Math.round(f.viento.kmh)} {f.viento.texto.charAt(0).toLowerCase() + f.viento.texto.slice(1)}
              </span>
            )}
            {f.viento?.rachaKmh != null && <span className={styles.sub}>rachas {Math.round(f.viento.rachaKmh)}</span>}
          </td>
        </>
      )}
    </tr>
  );
}
