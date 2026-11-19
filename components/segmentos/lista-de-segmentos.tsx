"use client";

import { useState } from "react";
import Link from "next/link";
import { Bike, Footprints } from "lucide-react";

import { NOMBRE_DEL_DEPORTE } from "@/lib/rutas/mis-rutas";
import { entero, fechaDeTabla, kmSolos, marcaDelPaso, masQueElMejor, medidasDelSegmento, pendienteSola, reloj, type PasoBreve, type SegmentoEnLaLista } from "@/lib/segmentos/resumen";
import type { DeporteDeSegmento } from "@/lib/segmentos/segmento";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { Casilla } from "@/components/ui/casilla";
import { cn } from "@/lib/utils";

import styles from "./segmentos.module.css";

/**
 * LA LISTA DE «MIS SEGMENTOS» (`/rutas/segmentos`): una fila por segmento, los
 * de pasada más reciente primero (llegan ya ordenados), con su mejor tiempo, el
 * último y lo que los separa. Sin mapa: una lista no gasta un contexto WebGL.
 *
 * A 375 px las medidas (km · % · veces, este último solo el número: no cabe
 * la palabra) van bajo el nombre; desde 768 son columnas. Si hay segmentos de bici y de carrera, dos chips los filtran (y
 * cada fila lleva su icono). La fila entera abre la ficha.
 *
 * Los ARCHIVADOS (ya no se miden) van plegados: no salen hasta que se toca su
 * chip «Archivados · n», y entonces van al final, apagados. Si todos lo están,
 * salen sin más.
 *
 * Los de SU ENTRENADOR (solo aquellos en los que tiene algún tiempo) van en la
 * misma lista, con «De tu entrenador» bajo el nombre: los tiempos son los
 * suyos; el segmento no lo puede cambiar.
 *
 * Solo pinta: lo que enseña llega leído de `leerMisSegmentos`.
 */
const ICONO: Record<DeporteDeSegmento, typeof Bike> = { bici: Bike, carrera: Footprints };

function Tiempo({ paso, clase }: { paso: PasoBreve | null; clase?: string }) {
  if (!paso) return <span className={styles.apagado}>—</span>;
  const marca = marcaDelPaso(paso);
  return (
    <span className={clase}>
      {reloj(paso.duracionS)}
      {marca && (
        <span className={styles.marca} title={marca.texto}>
          <span aria-hidden>{marca.signo}</span>
          <span className="sr-only"> ({marca.texto})</span>
        </span>
      )}
    </span>
  );
}

export function ListaDeSegmentos({ segmentos, anoActual }: { segmentos: readonly SegmentoEnLaLista[]; anoActual: number }) {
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
        <div className={styles.chips} role="group" aria-label="Filtros">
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
      )}
      <div className={cn("vidrio concentrica", styles.tarjetaTabla)}>
        <table className={styles.tabla} aria-label="Mis segmentos">
          <thead>
            <tr>
              <th scope="col" className={styles.th}>Segmento</th>
              <th scope="col" className={cn(styles.th, styles.soloAncho)}>km</th>
              <th scope="col" className={cn(styles.th, styles.soloAncho)}>%</th>
              <th scope="col" className={cn(styles.th, styles.soloAncho)}>m+</th>
              <th scope="col" className={cn(styles.th, styles.soloAncho)}>Veces</th>
              <th scope="col" className={styles.th}>Mejor</th>
              <th scope="col" className={styles.th}>Último</th>
              <th scope="col" className={styles.th}>Δ</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((s) => {
              const Icono = ICONO[s.deporte];
              const { mejor, ultimo, deltaS, veces } = s.resumen;
              const esElMejor = !!mejor && !!ultimo && mejor.inicioAt === ultimo.inicioAt && mejor.actividadId === ultimo.actividadId;
              return (
                <tr key={s.id} className={styles.fila}>
                  <td className={cn(styles.td, styles.celdaNombre)}>
                    <Link href={`/rutas/segmentos/${s.id}`} transitionTypes={IR_AL_DETALLE} className={cn(styles.enlaceDeFila, styles.nombre, s.archivadoAt && styles.archivado)}>
                      {hayDos && <Icono className="size-4" aria-label={NOMBRE_DEL_DEPORTE[s.deporte]} />}
                      {s.nombre}
                    </Link>
                    <span className={cn(styles.medidas, styles.soloEstrecho)}>
                      {medidasDelSegmento({ largoM: s.largoM, pendientePct: s.pendientePct, subidaM: 0 })} · <span aria-label={veces === 1 ? "1 vez" : `${veces} veces`}>{veces}</span>
                    </span>
                    {s.delEntrenador && <span className={styles.medidas}>De tu entrenador</span>}
                  </td>
                  <td className={cn(styles.td, styles.soloAncho)}>{kmSolos(s.largoM)}</td>
                  <td className={cn(styles.td, styles.soloAncho)}>{pendienteSola(s.pendientePct)}</td>
                  <td className={cn(styles.td, styles.soloAncho)}>{s.subidaM > 0 ? entero(s.subidaM) : "—"}</td>
                  <td className={cn(styles.td, styles.soloAncho)}>{veces}</td>
                  <td className={styles.td}>
                    <Tiempo paso={mejor} clase={styles.mejor} />
                  </td>
                  <td className={styles.td}>
                    <Tiempo paso={ultimo} />
                    {ultimo && <span className={styles.fechaDebajo}>{fechaDeTabla(ultimo.inicioAt, anoActual)}</span>}
                  </td>
                  <td className={cn(styles.td, !esElMejor && deltaS ? undefined : styles.apagado)}>{masQueElMejor(esElMejor ? 0 : deltaS)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
