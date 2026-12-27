"use client";

import { useState } from "react";
import { Bike, ChevronRight, Footprints } from "lucide-react";

import { NOMBRE_DEL_DEPORTE } from "@/lib/rutas/mis-rutas";
import { fechaDeTabla, marcaDelPaso, masQueElMejor, medidasDelSegmento, reloj, type PasoBreve, type SegmentoEnLaLista } from "@/lib/segmentos/resumen";
import type { DeporteDeSegmento } from "@/lib/segmentos/segmento";
import { CLASE_FILA, GrupoDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { EnlaceQueViaja } from "@/components/layout/titulo-que-viaja";
import { Compartido, IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import { Casilla } from "@/components/ui/casilla";
import { cn } from "@/lib/utils";

import { SeccionDeRutas } from "./seccion";
import r from "./rutas-ajustes.module.css";

/**
 * LA LISTA DE «MIS SEGMENTOS» (`/rutas/segmentos`) como un grupo de Ajustes
 * (base de iPhone, 23-dic-2026): una fila por segmento, los de pasada más
 * reciente primero (llegan ya ordenados). En cada una, el nombre; debajo, sus
 * medidas y las veces, y el último tiempo con lo que lo separa del mejor y su
 * fecha; a la derecha, el mejor tiempo. La fila entera abre la ficha.
 *
 * Sustituye a la tabla que había (los mismos datos y los mismos filtros), con
 * otra forma:
 *  · si hay segmentos de bici y de carrera, dos chips los filtran (y cada fila
 *    lleva su icono);
 *  · los ARCHIVADOS (ya no se miden) van plegados: no salen hasta que se toca
 *    su chip «Archivados · n», y entonces van apagados. Si todos lo están,
 *    salen sin más;
 *  · los de SU ENTRENADOR (solo aquellos en los que tiene algún tiempo) van en
 *    la misma lista, con «De tu entrenador»: los tiempos son los suyos.
 *
 * Solo pinta: lo que enseña llega leído de `leerMisSegmentos`.
 */
const ICONO: Record<DeporteDeSegmento, typeof Bike> = { bici: Bike, carrera: Footprints };

function Marca({ paso }: { paso: PasoBreve }) {
  const marca = marcaDelPaso(paso);
  if (!marca) return null;
  return (
    <span title={marca.texto}>
      {" "}
      <span aria-hidden>{marca.signo}</span>
      <span className="sr-only"> ({marca.texto})</span>
    </span>
  );
}

export function FilasDeSegmentos({ segmentos, anoActual }: { segmentos: readonly SegmentoEnLaLista[]; anoActual: number }) {
  const deportes = (["bici", "carrera"] as const).filter((d) => segmentos.some((s) => s.deporte === d));
  const [solo, setSolo] = useState<DeporteDeSegmento | null>(null);
  const [conArchivados, setConArchivados] = useState(false);
  const hayDos = deportes.length > 1;
  const archivados = segmentos.filter((s) => s.archivadoAt).length;
  const plegados = archivados > 0 && archivados < segmentos.length;
  const visibles = segmentos.filter((s) => (!solo || !hayDos || s.deporte === solo) && (!plegados || conArchivados || !s.archivadoAt));

  return (
    <>
      {(hayDos || plegados) && (
        <SeccionDeRutas id="segmentos-filtros">
          <div className={r.chips} role="group" aria-label="Filtros">
            {hayDos &&
              deportes.map((d) => (
                <Casilla key={d} activa={solo === d} onClick={() => setSolo(solo === d ? null : d)}>
                  {NOMBRE_DEL_DEPORTE[d]}
                </Casilla>
              ))}
            {plegados && (
              <Casilla activa={conArchivados} onClick={() => setConArchivados(!conArchivados)}>
                Archivados · {archivados}
              </Casilla>
            )}
          </div>
        </SeccionDeRutas>
      )}
      <GrupoDeAjustes id="segmentos-guardados" titulo="Tus segmentos">
        {visibles.length === 0 && (
          <p className="px-4 py-[11px] text-[15px] leading-5 text-[color:var(--color-fg-muted)]">Ningún segmento con estos filtros.</p>
        )}
        {visibles.map((s) => {
          const Icono = ICONO[s.deporte];
          const { mejor, ultimo, deltaS, veces } = s.resumen;
          const esElMejor = !!mejor && !!ultimo && mejor.inicioAt === ultimo.inicioAt && mejor.actividadId === ultimo.actividadId;
          return (
            <EnlaceQueViaja
              key={s.id}
              viaja={{ nombre: nombreCompartido.segmento(s.id), texto: s.nombre }}
              href={`/rutas/segmentos/${s.id}`}
              transitionTypes={IR_AL_DETALLE}
              className={CLASE_FILA}
            >
              <span className={f.texto}>
                <span className={cn(f.titulo, r.nombre, s.archivadoAt && r.archivado)}>
                  {hayDos && <Icono className={r.iconoDeDeporte} aria-label={NOMBRE_DEL_DEPORTE[s.deporte]} />}
                  <Compartido nombre={nombreCompartido.segmento(s.id)}>
                    <span className={r.nombreQueViaja}>{s.nombre}</span>
                  </Compartido>
                </span>
                <span className={f.detalle}>
                  {medidasDelSegmento(s)} · {veces === 1 ? "1 vez" : `${veces} veces`}
                  {s.delEntrenador ? " · De tu entrenador" : ""}
                  {s.archivadoAt ? " · Archivado" : ""}
                </span>
                <span className={cn(f.detalle, "tabular-nums")}>
                  {ultimo ? (
                    <>
                      Último: {reloj(ultimo.duracionS)}
                      <Marca paso={ultimo} />
                      {!esElMejor && deltaS ? ` · ${masQueElMejor(deltaS)}` : ""} · {fechaDeTabla(ultimo.inicioAt, anoActual)}
                    </>
                  ) : (
                    "Aún sin tiempos"
                  )}
                </span>
              </span>
              <span className={r.tiempos}>
                {mejor ? (
                  <>
                    <span className={r.tiempoMejor}>
                      {reloj(mejor.duracionS)}
                      <Marca paso={mejor} />
                    </span>
                    <span className={r.tiempoUltimo}>mejor</span>
                  </>
                ) : (
                  <span className={r.tiempoUltimo} aria-label="Sin mejor tiempo">
                    —
                  </span>
                )}
              </span>
              <ChevronRight className={f.chevron} strokeWidth={2.5} aria-hidden />
            </EnlaceQueViaja>
          );
        })}
      </GrupoDeAjustes>
    </>
  );
}
