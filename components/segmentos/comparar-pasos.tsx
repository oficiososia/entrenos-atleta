"use client";

import { useRouter } from "next/navigation";

import { Select } from "@/components/ui/select";
import { fechaDeTabla, largoCorto, masQueElMejor, reloj } from "@/lib/segmentos/resumen";
import type { TramoComparado } from "@/lib/segmentos/comparar";
import type { PasoPorSegmento } from "@/lib/segmentos/segmento";
import { cn } from "@/lib/utils";

import styles from "./segmentos.module.css";

/**
 * COMPARAR DOS PASOS (`/rutas/segmentos/[id]/comparar`): elegir A y B (por
 * defecto, el mejor y el último) y, tramo a tramo, lo que tardó cada uno, la
 * diferencia del tramo y lo que B lleva acumulado sobre A. La barra de cada
 * fila es esa diferencia: verde si B fue más rápido, roja si más lento.
 * Tablas densas, sin leyendas (norma del dueño).
 */
function etiqueta(p: PasoPorSegmento, anoActual: number): string {
  return `${fechaDeTabla(p.inicioAt, anoActual)}${p.indice > 1 ? ` · ${p.indice}` : ""} · ${reloj(p.duracionS)}`;
}

export function ElegirPasos({ segmentoId, pasos, a, b, anoActual }: { segmentoId: string; pasos: readonly PasoPorSegmento[]; a: string; b: string; anoActual: number }) {
  const router = useRouter();
  const ir = (nuevoA: string, nuevoB: string) => router.replace(`/rutas/segmentos/${segmentoId}/comparar?a=${nuevoA}&b=${nuevoB}`, { scroll: false });
  return (
    <div className={styles.elegirPasos}>
      {(["a", "b"] as const).map((lado) => (
        <label key={lado} className={styles.elegirPaso}>
          <span className={styles.letraPaso} data-lado={lado}>
            {lado.toUpperCase()}
          </span>
          <Select
            tamano="compacto"
            value={lado === "a" ? a : b}
            onChange={(e) => (lado === "a" ? ir(e.target.value, e.target.value === b ? a : b) : ir(e.target.value === a ? b : a, e.target.value))}
          >
            {pasos.map((p) => (
              <option key={p.id} value={p.id}>
                {etiqueta(p, anoActual)}
              </option>
            ))}
          </Select>
        </label>
      ))}
    </div>
  );
}

export function TablaDeTramos({ tramos }: { tramos: readonly TramoComparado[] }) {
  const mayor = Math.max(1, ...tramos.map((t) => Math.abs(t.bS - t.aS)));
  return (
    <div className={styles.desliza}>
      <table className={styles.tabla} aria-label="Tramo a tramo">
        <thead>
          <tr>
            <th scope="col" className={cn(styles.th, styles.fija)}>
              Tramo
            </th>
            <th scope="col" className={styles.th}>
              A
            </th>
            <th scope="col" className={styles.th}>
              B
            </th>
            <th scope="col" className={styles.th}>
              Δ
            </th>
            <th scope="col" className={styles.th}>
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {tramos.map((t) => {
            const d = Math.round(t.bS - t.aS);
            return (
              <tr key={t.desdeM} className={styles.fila}>
                <td className={cn(styles.td, styles.fija)}>
                  {largoCorto(t.desdeM)}–{largoCorto(t.hastaM)}
                </td>
                <td className={styles.td}>{reloj(t.aS)}</td>
                <td className={styles.td}>{reloj(t.bS)}</td>
                <td className={cn(styles.td, styles.celdaDiferencia)}>
                  <span className={styles.barraDiferencia} data-signo={d < 0 ? "gana" : d > 0 ? "pierde" : "igual"} style={{ inlineSize: `${(Math.abs(d) / mayor) * 100}%` }} aria-hidden />
                  <span className={styles.cifraDiferencia}>{d === 0 ? "=" : masQueElMejor(d)}</span>
                </td>
                <td className={cn(styles.td, styles.apagado)}>{Math.round(t.acumuladoS) === 0 ? "=" : masQueElMejor(Math.round(t.acumuladoS))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
