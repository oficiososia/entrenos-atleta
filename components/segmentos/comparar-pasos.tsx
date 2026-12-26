"use client";

import { useRouter } from "next/navigation";

import k from "@/components/cuenta/ajustes.module.css";
import { Select } from "@/components/ui/select";
import { fechaDeTabla, largoCorto, masQueElMejor, reloj } from "@/lib/segmentos/resumen";
import type { TramoComparado } from "@/lib/segmentos/comparar";
import type { PasoPorSegmento } from "@/lib/segmentos/segmento";
import { cn } from "@/lib/utils";

import z from "./segmentos-ajustes.module.css";

/**
 * COMPARAR DOS PASOS (`/rutas/segmentos/[id]/comparar`): elegir A y B (por
 * defecto, el mejor y el último) y, tramo a tramo, lo que tardó cada uno, la
 * diferencia del tramo y lo que B lleva acumulado sobre A. La barra de cada
 * fila es esa diferencia: verde si B fue más rápido, roja si más lento.
 * Tablas densas, sin leyendas (norma del dueño).
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): cada paso, en una fila de
 * su grupo con su letra y su desplegable; la tabla, en su tarjeta lisa
 * (`segmentos-ajustes.module.css`).
 */
function etiqueta(p: PasoPorSegmento, anoActual: number): string {
  return `${fechaDeTabla(p.inicioAt, anoActual)}${p.indice > 1 ? ` · ${p.indice}` : ""} · ${reloj(p.duracionS)}`;
}

/** La letra de un paso, en el cuadrado de su fila. */
export function LetraDelPaso({ lado }: { lado: "a" | "b" }) {
  return (
    <span className={z.letra} data-lado={lado} aria-hidden>
      {lado.toUpperCase()}
    </span>
  );
}

/** Las dos filas de elegir, para dentro de un `<GrupoDeAjustes>`. */
export function ElegirPasos({ segmentoId, pasos, a, b, anoActual }: { segmentoId: string; pasos: readonly PasoPorSegmento[]; a: string; b: string; anoActual: number }) {
  const router = useRouter();
  const ir = (nuevoA: string, nuevoB: string) => router.replace(`/rutas/segmentos/${segmentoId}/comparar?a=${nuevoA}&b=${nuevoB}`, { scroll: false });
  return (
    <>
      {(["a", "b"] as const).map((lado) => (
        <label key={lado} className={cn(k.fila, z.filaDeElegir)}>
          <span className={z.letra} data-lado={lado}>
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
    </>
  );
}

export function TablaDeTramos({ tramos }: { tramos: readonly TramoComparado[] }) {
  const mayor = Math.max(1, ...tramos.map((t) => Math.abs(t.bS - t.aS)));
  return (
    <div className={cn(z.marcoDeTabla, z.desliza)}>
      <table className={z.tablaLisa} aria-label="Tramo a tramo">
        <thead>
          <tr>
            <th scope="col" className={z.celdaFija}>
              Tramo
            </th>
            <th scope="col">A</th>
            <th scope="col">B</th>
            <th scope="col">Δ</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {tramos.map((t) => {
            const d = Math.round(t.bS - t.aS);
            return (
              <tr key={t.desdeM}>
                <td className={z.celdaFija}>
                  {largoCorto(t.desdeM)}–{largoCorto(t.hastaM)}
                </td>
                <td>{reloj(t.aS)}</td>
                <td>{reloj(t.bS)}</td>
                <td className={z.celdaDiferencia}>
                  <span className={z.barraDiferencia} data-signo={d < 0 ? "gana" : d > 0 ? "pierde" : "igual"} style={{ inlineSize: `${(Math.abs(d) / mayor) * 100}%` }} aria-hidden />
                  <span className={z.cifraDiferencia}>{d === 0 ? "=" : masQueElMejor(d)}</span>
                </td>
                <td className={z.apagado}>{Math.round(t.acumuladoS) === 0 ? "=" : masQueElMejor(Math.round(t.acumuladoS))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
