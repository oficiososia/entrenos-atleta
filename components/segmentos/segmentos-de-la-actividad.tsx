import type { ReactNode } from "react";
import Link from "next/link";

import { nombreDeLaSubida, subidasALaVista } from "@/lib/segmentos/en-la-actividad";
import { entero, kmSolos, largoCorto, marcaDelPaso, masQueElMejor, pendienteSola, reloj, ritmoDe } from "@/lib/segmentos/resumen";
import type { PasoPrevisto, SegmentosDeLaActividad as Datos, SegmentosEmpezados } from "@/lib/segmentos/segmentos-queries";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { buttonClassName } from "@/components/ui/button-clases";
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
 *
 * `HuecoDeSegmentos` guarda su sitio mientras llega la segunda fase de esa
 * lectura: las MISMAS tablas y las mismas filas, inertes, con todo lo que ya se
 * sabe. Tapado va solo lo que falta (el puesto y lo que le saca el mejor) y lo
 * que se pulsa.
 */
/** Una medida no se parte entre su cifra y su unidad («44» en una línea y «m+» en la siguiente). */
const sinPartir = (texto: string): string => texto.split(" ").join(String.fromCharCode(0xa0));

/** La tarjeta de «Segmentos» con su cabecera; las filas las pone quien la usa. */
function TablaDePasos({ titulo, corriendo, conVatios, children }: { titulo: string; corriendo: boolean; conVatios: boolean; children: ReactNode }) {
  return (
    <section className={cn("vidrio concentrica", styles.tarjetaTabla)}>
      <h2 className="rotulo px-3.5 pt-3.5 pb-2">{titulo}</h2>
      <div className={styles.desliza}>
        <table className={styles.tabla} aria-label="Segmentos de esta actividad">
          <thead>
            <tr>
              <th scope="col" className={cn(styles.th, styles.thAncha)}>Segmento</th>
              <th scope="col" className={styles.th}>Tiempo</th>
              <th scope="col" className={styles.th}>Δ</th>
              {corriendo && <th scope="col" className={styles.th}>/km</th>}
              {conVatios && <th scope="col" className={styles.th}>W</th>}
              <th scope="col" className={cn(styles.th, styles.soloAncho)}>N.º</th>
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * La fila de un paso. `sitio` es lo que depende de todas las veces que hizo el
 * segmento; sin él (`null`, aún por llegar) esos dos valores van tapados, con
 * uno de su ancho debajo para que el nombre parta por donde partirá, y el
 * nombre no es un enlace.
 */
function FilaDeUnPaso({
  paso,
  segmento,
  enEstaSalida,
  conPuesto,
  corriendo,
  conVatios,
  sitio,
}: PasoPrevisto & { corriendo: boolean; conVatios: boolean; sitio: { esElMejor: boolean; delta: string; lugar: string } | null }) {
  const marca = marcaDelPaso(paso);
  const esElMejor = !!sitio?.esElMejor;
  const tapado = (deSuAncho: string) => <span className={cn("esqueleto", styles.tapado, styles.valorTapado)}>{deSuAncho}</span>;
  const lugar = !conPuesto ? "—" : sitio ? sitio.lugar : tapado("0 de 0");
  const nombre = (
    <span>
      {segmento.nombre}
      {enEstaSalida > 1 && <span className={styles.apagado}> · {paso.indice}</span>}
    </span>
  );
  return (
    <tr className={styles.fila}>
      <td className={cn(styles.td, styles.celdaNombre)}>
        {sitio ? (
          <Link href={`/rutas/segmentos/${segmento.id}`} transitionTypes={IR_AL_DETALLE} className={cn(styles.enlaceDeFila, styles.nombre)}>
            {nombre}
          </Link>
        ) : (
          <span className={styles.nombre}>{nombre}</span>
        )}
        {conPuesto && <span className={cn(styles.medidas, styles.soloEstrecho)}>{lugar}</span>}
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
      <td className={cn(styles.td, !esElMejor && styles.apagado)}>{sitio ? sitio.delta : tapado("+0:00")}</td>
      {corriendo && <td className={styles.td}>{ritmoDe(paso.velocidadMs)}</td>}
      {conVatios && <td className={styles.td}>{entero(paso.potenciaW)}</td>}
      <td className={cn(styles.td, styles.soloAncho, !conPuesto && styles.apagado)}>{lugar}</td>
    </tr>
  );
}

/** La tarjeta de «Subidas». `accion` es la última celda de cada fila («Guardar», o su hueco). */
function TablaDeSubidas({
  titulo,
  subidas,
  corriendo,
  accion,
}: {
  titulo: string;
  subidas: Datos["subidas"];
  corriendo: boolean;
  accion: (s: Datos["subidas"][number]) => ReactNode;
}) {
  const conVatios = subidas.some((s) => s.potenciaW != null);
  const aLaVista = subidasALaVista(subidas);
  return (
    <section className={cn("vidrio concentrica", styles.tarjetaTabla)}>
      <h2 className="rotulo px-3.5 pt-3.5 pb-2">{titulo}</h2>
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
              {conVatios && <th scope="col" className={styles.th}>W</th>}
              <th scope="col" className={styles.th}>
                <span className="sr-only">Guardar</span>
              </th>
            </tr>
          </thead>
          <FilasPlegadas
            columnas={6 + (corriendo ? 1 : 0) + (conVatios ? 1 : 0)}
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
                  {conVatios && <td className={styles.td}>{entero(s.potenciaW)}</td>}
                  <td className={cn(styles.td, styles.celdaAccion)}>{accion(s)}</td>
                </tr>
              ),
            }))}
          />
        </table>
      </div>
    </section>
  );
}

/**
 * El sitio de las tablas mientras se leen las demás veces de cada segmento.
 * Enseña lo que ya es definitivo (nombres, tiempos, ritmo, vatios y subidas) y
 * por eso mide lo que medirán. Es `inert`: ni se pulsa, ni recibe el foco, ni
 * lo lee un lector de pantalla.
 */
export function HuecoDeSegmentos({ deporte, previsto }: Pick<Extract<SegmentosEmpezados, { acabado: false }>, "deporte" | "previsto">) {
  const { pasos, subidas } = previsto;
  const corriendo = deporte === "carrera";
  const conVatios = pasos.some((p) => p.paso.potenciaW != null);
  return (
    <div data-hueco="segmentos" aria-busy="true">
      <div className={cn(styles.deLaActividad, styles.porLlegar)} inert>
        <TablaDePasos titulo={`Segmentos · ${pasos.length}`} corriendo={corriendo} conVatios={conVatios}>
          {pasos.map((p) => (
            <FilaDeUnPaso key={p.paso.id} {...p} corriendo={corriendo} conVatios={conVatios} sitio={null} />
          ))}
        </TablaDePasos>
        {subidas.length > 0 && (
          <TablaDeSubidas
            titulo={`Subidas · ${subidas.length}`}
            subidas={subidas}
            corriendo={corriendo}
            accion={() => <span className={cn(buttonClassName({ variant: "outline", size: "sm" }), "esqueleto", styles.tapado)}>Guardar</span>}
          />
        )}
      </div>
    </div>
  );
}

export function SegmentosDeLaActividad({ actividadId, datos }: { actividadId: string; datos: Datos }) {
  const { pasos, subidas, deporte } = datos;
  if (pasos !== null && pasos.length === 0 && subidas.length === 0) return null;
  const corriendo = deporte === "carrera";
  const pasosConVatios = !!pasos?.some((f) => f.paso.potenciaW != null);

  return (
    <div className={styles.deLaActividad} data-testid="segmentos-de-la-actividad">
      {pasos === null ? (
        <section className={cn("vidrio concentrica", styles.tarjetaTabla)}>
          <h2 className="rotulo px-3.5 pt-3.5 pb-2">Segmentos</h2>
          <p className={styles.sinLeer}>No se han podido leer tus segmentos.</p>
        </section>
      ) : (
        pasos.length > 0 && (
          <TablaDePasos titulo={`Segmentos · ${pasos.length}`} corriendo={corriendo} conVatios={pasosConVatios}>
            {pasos.map(({ esElMejor, deltaS, puesto, de, ...p }) => (
              <FilaDeUnPaso
                key={p.paso.id}
                {...p}
                conPuesto={puesto != null}
                corriendo={corriendo}
                conVatios={pasosConVatios}
                sitio={{ esElMejor, delta: esElMejor ? "Mejor" : masQueElMejor(deltaS), lugar: `${puesto} de ${de}` }}
              />
            ))}
          </TablaDePasos>
        )
      )}

      {subidas.length > 0 && (
        <TablaDeSubidas
          titulo={`Subidas · ${subidas.length}`}
          subidas={subidas}
          corriendo={corriendo}
          accion={(s) => (
            <GuardarSubida
              actividadId={actividadId}
              desdeM={s.desdeM}
              hastaM={s.hastaM}
              nombreDePartida={nombreDeLaSubida(s)}
              etiqueta={`Guardar la subida del km ${kmSolos(s.desdeM)}`}
            />
          )}
        />
      )}
    </div>
  );
}
