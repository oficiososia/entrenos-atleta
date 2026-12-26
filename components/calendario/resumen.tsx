import type { FilaDelResumen, FormaDeLaSemana } from "@/lib/athlete/semana-del-calendario";
import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { SportIcon } from "@/components/icons/sport";

import { DISCIPLINE_LABEL } from "./dias";
import styles from "./semanas.module.css";

/**
 * resumen.tsx — las piezas del RESUMEN de un periodo del calendario: la forma
 * del domingo (CTL · ATL · TSB) y las filas «hecho / planificado» con su
 * barra. Las cifras, en texto, salen de `resumenDeLaSemana` (puro); aquí solo
 * se pintan. Las usan la tarjeta de volumen de la vista Semana
 * (`vista-semana.tsx`) y el resumen de la agenda.
 *
 * Las filas comparten columnas (`subgrid`): van SIEMPRE dentro de
 * `FilasDeResumen`, que pone la rejilla.
 */

function conSigno(v: number): string {
  const r = Math.round(v);
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
}

/** «Sin dato» en una cifra del resumen (`null` o «—»): no se pinta. */
function conDato(v: string | null): v is string {
  return v != null && v !== "—";
}

/** CTL · ATL · TSB del domingo. Sin dato no se pinta: nada de tres «—». */
export function LaForma({ forma }: { forma: FormaDeLaSemana }) {
  const valores: Array<[string, string]> = [
    ["CTL", String(Math.round(forma.ctl))],
    ["ATL", String(Math.round(forma.atl))],
    ["TSB", conSigno(forma.tsb)],
  ];
  return (
    <dl
      className={styles.forma}
      data-prevista={forma.prevista || undefined}
      title={forma.prevista ? "Previsión: la semana aún no ha acabado" : undefined}
    >
      {valores.map(([nombre, valor]) => (
        <div key={nombre} className={styles.formaItem}>
          <dt className={styles.formaNombre}>{nombre}</dt>
          <dd className={styles.formaValor}>{forma.prevista ? `≈${valor}` : valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function EtiquetaDeFila({ fila }: { fila: FilaDelResumen }) {
  if (fila.deporte === "total") {
    return <span className={styles.filaEtiqueta}>{fila.medida === "tss" ? "TSS" : "Total"}</span>;
  }
  return (
    <span
      className={styles.filaIcono}
      data-disciplina={fila.deporte}
      role="img"
      aria-label={`${DISCIPLINE_LABEL[fila.deporte]}${fila.medida === "distancia" ? ", distancia" : ""}`}
    >
      <SportIcon discipline={fila.deporte} className="size-3.5" aria-hidden />
    </span>
  );
}

/** Una fila «hecho / planificado» con su barra: lo hecho delante y en fuerte. */
export function FilaDeResumen({ fila }: { fila: FilaDelResumen }) {
  const fraccion = fila.fraccion;
  const hecho = conDato(fila.hecho) ? fila.hecho : null;
  const plan = conDato(fila.plan) ? fila.plan : null;
  return (
    <div
      className={styles.fila}
      data-resumen-fila={fila.clave}
      data-total={fila.deporte === "total" || undefined}
    >
      <EtiquetaDeFila fila={fila} />
      {fraccion != null ? (
        <div
          role="meter"
          aria-label={`${Math.round(fraccion * 100)} % de lo planificado`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.min(fraccion, 1) * 100)}
          className={styles.medidor}
        >
          <EntradaDeTrazos
            como="div"
            className={styles.medidorRelleno}
            data-trazo="barra"
            data-disciplina={fila.deporte}
            style={{ width: `${Math.min(fraccion, 1) * 100}%` }}
          />
        </div>
      ) : null}
      <span className={styles.filaCifras}>
        {hecho ? <span className={styles.hecho}>{hecho}</span> : null}
        {hecho && plan ? <span className={styles.barra}>/</span> : null}
        {plan ? <span className={styles.plan}>{plan}</span> : null}
        {fila.unidad ? <span className={styles.unidad}>{fila.unidad}</span> : null}
      </span>
    </div>
  );
}

/** La rejilla de las filas: etiqueta · barra · cifras, alineadas entre filas. */
export function FilasDeResumen({ filas }: { filas: FilaDelResumen[] }) {
  if (filas.length === 0) return null;
  return (
    <div className={styles.filas}>
      {filas.map((f) => (
        <FilaDeResumen key={f.clave} fila={f} />
      ))}
    </div>
  );
}
