"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp } from "lucide-react";

import {
  alTocarLaCabecera,
  columnasDeTiempos,
  diaEnMadrid,
  entero,
  fechaDeTabla,
  marcaDelPaso,
  masQueElMejor,
  ORDEN_INICIAL,
  ordenarPasos,
  reloj,
  ritmoDe,
  type ColumnaDeTiempos,
} from "@/lib/segmentos/resumen";
import type { DeporteDeSegmento, PasoPorSegmento } from "@/lib/segmentos/segmento";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { Casilla } from "@/components/ui/casilla";
import { cn } from "@/lib/utils";

import r from "@/components/rutas/rutas-ajustes.module.css";

import z from "./segmentos-ajustes.module.css";

/**
 * LA TABLA «TIEMPOS» de la ficha de un segmento: una fila por paso, el más
 * reciente primero. Tocar una cabecera ordena por ella (otra vez, al revés);
 * tocar una fila abre su actividad. El mejor va en negrita; cada paso lleva lo
 * que tarda de más sobre él. Un paso con el GPS dudoso o con una parada lleva
 * su marca pegada al tiempo, con su texto para lector de pantalla.
 *
 * Las columnas sin dato en ningún paso no se pintan; en carrera, el ritmo va
 * antes que los vatios. La fecha queda fija al desplazar de lado. Con pasos de
 * más de un año, un chip por año.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): los chips sobre la tabla y la
 * tabla en su tarjeta lisa (`segmentos-ajustes.module.css`), con las cifras
 * `tabular-nums`.
 */
const CABECERA: Record<ColumnaDeTiempos, string> = { fecha: "Fecha", tiempo: "Tiempo", ritmo: "/km", potencia: "W", fc: "FC", vam: "VAM" };

export function TablaDeTiempos({ pasos, deporte, mejorId }: { pasos: readonly PasoPorSegmento[]; deporte: DeporteDeSegmento; mejorId: string | null }) {
  const [orden, setOrden] = useState(ORDEN_INICIAL);
  const [ano, setAno] = useState<string | null>(null);
  const anos = useMemo(() => [...new Set(pasos.map((p) => diaEnMadrid(p.inicioAt).slice(0, 4)))].sort().reverse(), [pasos]);
  const columnas = useMemo(() => columnasDeTiempos(pasos, deporte), [pasos, deporte]);
  const mejorS = pasos.find((p) => p.id === mejorId)?.duracionS ?? null;
  const filas = useMemo(
    () => ordenarPasos(ano && anos.length > 1 ? pasos.filter((p) => diaEnMadrid(p.inicioAt).startsWith(ano)) : pasos, orden),
    [pasos, orden, ano, anos],
  );

  const celda = (p: PasoPorSegmento, c: ColumnaDeTiempos) => {
    if (c === "ritmo") return ritmoDe(p.velocidadMs);
    if (c === "potencia") return entero(p.potenciaW);
    if (c === "fc") return entero(p.fcMedia);
    return entero(p.vamMh);
  };

  return (
    <div className={r.pila}>
      {anos.length > 1 && (
        <div className={r.chips} role="group" aria-label="Año">
          {anos.map((a) => (
            <Casilla key={a} activa={ano === a} onClick={() => setAno(ano === a ? null : a)}>
              {a}
            </Casilla>
          ))}
        </div>
      )}
      <div className={cn(z.marcoDeTabla, z.desliza)}>
        <table className={z.tablaLisa} aria-label="Tiempos">
          <thead>
            <tr>
              {columnas.map((c, i) => {
                const activa = orden.por === c;
                const Flecha = orden.ascendente ? ChevronUp : ChevronDown;
                return (
                  <Fragment key={c}>
                    <th
                      scope="col"
                      className={cn(z.thQueOrdena, i === 0 && z.celdaFija)}
                      aria-sort={activa ? (orden.ascendente ? "ascending" : "descending") : undefined}
                    >
                      <button type="button" className={z.ordenar} aria-pressed={activa} onClick={() => setOrden((o) => alTocarLaCabecera(o, c))}>
                        {CABECERA[c]}
                        {activa && <Flecha className="size-4" aria-hidden />}
                      </button>
                    </th>
                    {c === "tiempo" && <th scope="col">Δ</th>}
                  </Fragment>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filas.map((p) => {
              const marca = marcaDelPaso(p);
              const esMejor = p.id === mejorId;
              return (
                <tr key={p.id} className={z.filaDeTabla}>
                  {columnas.map((c) =>
                    c === "fecha" ? (
                      <td key={c} className={z.celdaFija}>
                        <Link href={`/actividades/${p.actividadId}`} transitionTypes={IR_AL_DETALLE} className={z.enlaceDeFila}>
                          {fechaDeTabla(p.inicioAt)}
                          {p.indice > 1 && <span className={z.apagado}> · {p.indice}</span>}
                        </Link>
                      </td>
                    ) : c === "tiempo" ? (
                      <Fragment key={c}>
                        <td className={esMejor ? z.mejor : undefined}>
                          {reloj(p.duracionS)}
                          {marca && (
                            <span className={z.marca} title={marca.texto}>
                              <span aria-hidden>{marca.signo}</span>
                              <span className="sr-only"> ({marca.texto})</span>
                            </span>
                          )}
                        </td>
                        <td className={z.apagado}>{esMejor || mejorS == null ? "—" : masQueElMejor(Math.round(p.duracionS) - Math.round(mejorS))}</td>
                      </Fragment>
                    ) : (
                      <td key={c}>{celda(p, c)}</td>
                    ),
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
