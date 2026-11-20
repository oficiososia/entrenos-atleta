import Link from "next/link";

import { nombreDeLaSubida, subidasALaVista } from "@/lib/segmentos/en-la-actividad";
import { entero, kmSolos, largoCorto, marcaDelPaso, masQueElMejor, pendienteSola, reloj, ritmoDe } from "@/lib/segmentos/resumen";
import type { SegmentosDeLaActividad as Datos } from "@/lib/segmentos/segmentos-queries";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { cn } from "@/lib/utils";

import { FilasPlegadas } from "./filas-plegadas";
import { GuardarSubida } from "./guardar-subida";
import styles from "./segmentos.module.css";

/**
 * «MIS SEGMENTOS» EN EL DETALLE DE UNA ACTIVIDAD (pestaña «Recorrido»): dos
 * tablas densas, cada una solo si tiene filas.
 *
 *   · «Segmentos»: por qué segmentos pasó esa salida (los suyos y los de su
 *     entrenador, estos con «De tu entrenador») — el tiempo, lo que
 *     le saca el mejor («Mejor» si lo es) y su puesto entre todas las veces
 *     que lo ha hecho. La fila abre la ficha del segmento. Un paso con el GPS
 *     dudoso o con una parada lleva su marca y no tiene puesto.
 *   · «Subidas»: las cuestas de su perfil que aún no son un segmento, con su
 *     tiempo de ese día y «Guardar» (`GuardarSubida`: un toque). Sin
 *     categorías. Con muchas, se ven las cinco que más suben y las demás van
 *     plegadas tras «Ver las N» (`subidasALaVista`, `FilasPlegadas`).
 *
 * A 375 px las medidas de cada fila van bajo su primera celda (el patrón de
 * la lista de segmentos); desde 768 son columnas. En carrera, el ritmo; los
 * vatios, si esa salida los trae.
 *
 * SOLO PINTA: todo llega leído y calculado de `leerSegmentosDeLaActividad`
 * (los pasos ya estaban medidos; las subidas no se guardan).
 */
/** Una medida no se parte entre su cifra y su unidad («44» en una línea y «m+» en la siguiente). */
const sinPartir = (texto: string): string => texto.split(" ").join(String.fromCharCode(0xa0));

export function SegmentosDeLaActividad({ actividadId, datos }: { actividadId: string; datos: Datos }) {
  const { pasos, subidas, deporte } = datos;
  if (pasos !== null && pasos.length === 0 && subidas.length === 0) return null;
  const corriendo = deporte === "carrera";
  const pasosConVatios = !!pasos?.some((f) => f.paso.potenciaW != null);
  const subidasConVatios = subidas.some((s) => s.potenciaW != null);
  const aLaVista = subidasALaVista(subidas);

  return (
    <div className={styles.deLaActividad} data-testid="segmentos-de-la-actividad">
      {pasos === null ? (
        <section className={cn("vidrio concentrica", styles.tarjetaTabla)}>
          <h2 className="rotulo px-3.5 pt-3.5 pb-2">Segmentos</h2>
          <p className={styles.sinLeer}>No se han podido leer tus segmentos.</p>
        </section>
      ) : (
        pasos.length > 0 && (
          <section className={cn("vidrio concentrica", styles.tarjetaTabla)}>
            <h2 className="rotulo px-3.5 pt-3.5 pb-2">Segmentos · {pasos.length}</h2>
            <div className={styles.desliza}>
              <table className={styles.tabla} aria-label="Segmentos de esta actividad">
                <thead>
                  <tr>
                    <th scope="col" className={cn(styles.th, styles.thAncha)}>Segmento</th>
                    <th scope="col" className={styles.th}>Tiempo</th>
                    <th scope="col" className={styles.th}>Δ</th>
                    {corriendo && <th scope="col" className={styles.th}>/km</th>}
                    {pasosConVatios && <th scope="col" className={styles.th}>W</th>}
                    <th scope="col" className={cn(styles.th, styles.soloAncho)}>N.º</th>
                  </tr>
                </thead>
                <tbody>
                  {pasos.map(({ paso, segmento, enEstaSalida, esElMejor, deltaS, puesto, de }) => {
                    const marca = marcaDelPaso(paso);
                    const lugar = puesto != null ? `${puesto} de ${de}` : "—";
                    return (
                      <tr key={paso.id} className={styles.fila}>
                        <td className={cn(styles.td, styles.celdaNombre)}>
                          <Link href={`/rutas/segmentos/${segmento.id}`} transitionTypes={IR_AL_DETALLE} className={cn(styles.enlaceDeFila, styles.nombre)}>
                            <span>
                              {segmento.nombre}
                              {enEstaSalida > 1 && <span className={styles.apagado}> · {paso.indice}</span>}
                            </span>
                          </Link>
                          {puesto != null && <span className={cn(styles.medidas, styles.soloEstrecho)}>{lugar}</span>}
                          {segmento.delEntrenador && <span className={styles.medidas}>De tu entrenador</span>}
                        </td>
                        <td className={cn(styles.td, esElMejor && styles.mejor)}>
                          {reloj(paso.duracionS)}
                          {marca && (
                            <span className={styles.marca} title={marca.texto}>
                              <span aria-hidden>{marca.signo}</span>
                              <span className="sr-only"> ({marca.texto})</span>
                            </span>
                          )}
                        </td>
                        <td className={cn(styles.td, !esElMejor && styles.apagado)}>{esElMejor ? "Mejor" : masQueElMejor(deltaS)}</td>
                        {corriendo && <td className={styles.td}>{ritmoDe(paso.velocidadMs)}</td>}
                        {pasosConVatios && <td className={styles.td}>{entero(paso.potenciaW)}</td>}
                        <td className={cn(styles.td, styles.soloAncho, puesto == null && styles.apagado)}>{lugar}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )
      )}

      {subidas.length > 0 && (
        <section className={cn("vidrio concentrica", styles.tarjetaTabla)}>
          <h2 className="rotulo px-3.5 pt-3.5 pb-2">Subidas · {subidas.length}</h2>
          <div className={styles.desliza}>
            <table className={styles.tabla} aria-label="Subidas de esta actividad">
              <thead>
                <tr>
                  <th scope="col" className={cn(styles.th, styles.thAnchaEnEstrecho)}>km</th>
                  <th scope="col" className={cn(styles.th, styles.soloAncho)}>Largo</th>
                  <th scope="col" className={cn(styles.th, styles.soloAncho)}>%</th>
                  <th scope="col" className={cn(styles.th, styles.soloAncho)}>m+</th>
                  <th scope="col" className={styles.th}>Tiempo</th>
                  {corriendo && <th scope="col" className={styles.th}>/km</th>}
                  {subidasConVatios && <th scope="col" className={styles.th}>W</th>}
                  <th scope="col" className={styles.th}>
                    <span className="sr-only">Guardar</span>
                  </th>
                </tr>
              </thead>
              <FilasPlegadas
                columnas={6 + (corriendo ? 1 : 0) + (subidasConVatios ? 1 : 0)}
                filas={subidas.map((s, i) => ({
                  clave: s.desdeM,
                  aLaVista: aLaVista[i],
                  fila: (
                    <tr className={styles.fila}>
                      <td className={cn(styles.td, styles.celdaNombre)}>
                        <span className={styles.nombre}>{kmSolos(s.desdeM)}</span>
                        <span className={cn(styles.medidas, styles.soloEstrecho)}>
                          {[largoCorto(s.largoM), `${pendienteSola(s.pendientePct)} %`, `${entero(s.subidaM)} m+`].map(sinPartir).join(" · ")}
                        </span>
                      </td>
                      <td className={cn(styles.td, styles.soloAncho)}>{largoCorto(s.largoM)}</td>
                      <td className={cn(styles.td, styles.soloAncho)}>{pendienteSola(s.pendientePct)}</td>
                      <td className={cn(styles.td, styles.soloAncho)}>{entero(s.subidaM)}</td>
                      <td className={styles.td}>{s.duracionS != null ? reloj(s.duracionS) : "—"}</td>
                      {corriendo && <td className={styles.td}>{ritmoDe(s.velocidadMs)}</td>}
                      {subidasConVatios && <td className={styles.td}>{entero(s.potenciaW)}</td>}
                      <td className={cn(styles.td, styles.celdaAccion)}>
                        <GuardarSubida
                          actividadId={actividadId}
                          desdeM={s.desdeM}
                          hastaM={s.hastaM}
                          nombreDePartida={nombreDeLaSubida(s)}
                          etiqueta={`Guardar la subida del km ${kmSolos(s.desdeM)}`}
                        />
                      </td>
                    </tr>
                  ),
                }))}
              />
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
