"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { duracionAlMinuto } from "@/lib/duracion";
import { indexar, type PrevisionDeLaRuta } from "@/lib/meteo/rejilla-de-la-ruta";
import { analizarSalida, mejorDe } from "@/lib/meteo/salida-en-ruta";
import { instanteDeMadrid } from "@/lib/meteo/tiempo-en-ruta";
import { MAX_COMPARADAS, MIN_COMPARADAS, type RutaGuardada, type RutaResumen } from "@/lib/rutas/mis-rutas";
import type { DeporteDeRuta } from "@/lib/rutas/paso-por-la-ruta";
import { cn } from "@/lib/utils";
import k from "@/components/cuenta/ajustes.module.css";
import { GrupoDeAjustes, GruposDeAjustes, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import { TiempoSinCargar } from "@/components/meteo/aviso-del-tiempo";
import { Casilla } from "@/components/ui/casilla";

import { DiasDeLaRuta } from "./dias-de-la-ruta";
import { PieDeLaRuta } from "./pie-de-la-ruta";
import { NotaDeRutas, SeccionDeRutas } from "./seccion";
import styles from "./mis-rutas.module.css";
import r from "./rutas-ajustes.module.css";

export interface RutaComparada {
  ruta: RutaGuardada;
  /** `null`: su previsión no se pudo leer. */
  prevision: PrevisionDeLaRuta | null;
}

/**
 * COMPARAR RUTAS (`/rutas/comparar`): de 2 a 4 de «Mis rutas», el mismo día y
 * la misma hora de salida, una fila por ruta con lo que decide cuál conviene:
 * el tiempo y la llegada (con el viento ya en el horario), los minutos con
 * lluvia y de cara y las temperaturas; la mejor por la regla de
 * `salida-en-ruta.ts`, marcada. Cada ruta va en su sentido guardado y a la
 * velocidad de sus últimas salidas de su deporte.
 *
 * Elegir rutas cambia la URL (`?r=`, solo ids) y el servidor trae sus
 * previsiones (una petición por ruta, en caché); cambiar la hora se recalcula
 * aquí.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): el día y las rutas bajo sus
 * rótulos, la salida en una fila de 44 con su campo a la derecha y la tabla en
 * su marco liso.
 */
export function CompararRutas({
  todas,
  comparadas,
  fecha,
  dias,
  salidaInicial,
  velocidades,
  atribucion,
}: {
  todas: readonly RutaResumen[];
  comparadas: readonly RutaComparada[];
  fecha: string;
  dias: readonly { fecha: string; href: string }[];
  salidaInicial: string;
  velocidades: Record<DeporteDeRuta, number>;
  atribucion: string;
}) {
  const router = useRouter();
  const [salida, setSalida] = useState(salidaInicial);
  const [cargando, empezar] = useTransition();
  const elegidas = comparadas.map((c) => c.ruta.id);
  const salidaMs = instanteDeMadrid(fecha, salida) ?? instanteDeMadrid(fecha, salidaInicial)!;

  const alternar = (id: string) => {
    const nuevas = elegidas.includes(id)
      ? elegidas.filter((x) => x !== id)
      : [...elegidas, id].slice(0, MAX_COMPARADAS);
    empezar(() =>
      router.replace(`/rutas/comparar?dia=${fecha}&r=${nuevas.join(",")}`, {
        scroll: false,
      }),
    );
  };

  const filas = useMemo(
    () =>
      comparadas.map((c) =>
        c.prevision
          ? analizarSalida(c.ruta.puntos, c.ruta.deporte, velocidades[c.ruta.deporte], salidaMs, indexar(c.prevision))
          : null,
      ),
    [comparadas, velocidades, salidaMs],
  );
  // Solo se compara lo comparable: el mismo deporte que la primera.
  const deporte = comparadas[0]?.ruta.deporte ?? "bici";
  const mejor = comparadas.length >= MIN_COMPARADAS ? mejorDe(filas, deporte) : null;
  const trazadas = comparadas.some((c) => c.ruta.origen === "pueblos" && !c.ruta.enLineaRecta);

  return (
    <GruposDeAjustes>
      <SeccionDeRutas id="comparar-dia" titulo="Día">
        <DiasDeLaRuta dias={dias} fecha={fecha} />
      </SeccionDeRutas>

      {todas.length > 0 && (
      <SeccionDeRutas id="comparar-rutas" titulo="Rutas" pie={`De ${MIN_COMPARADAS} a ${MAX_COMPARADAS} a la vez.`}>
        <div className={r.chips} role="group" aria-label="Rutas que se comparan">
          {todas.map((ruta) => {
            const dentro = elegidas.includes(ruta.id);
            return (
              <Casilla
                key={ruta.id}
                activa={dentro}
                disabled={cargando || (!dentro && elegidas.length >= MAX_COMPARADAS)}
                onClick={() => alternar(ruta.id)}
                className={r.nombre}
              >
                {ruta.nombre}
              </Casilla>
            );
          })}
        </div>
      </SeccionDeRutas>
      )}

      <GrupoDeAjustes id="comparar-salida">
        <div className={k.fila}>
          <label htmlFor="comparar-salida-hora" className={cn(pf.etiqueta, "flex-1")}>
            Salida
          </label>
          <input
            id="comparar-salida-hora"
            type="time"
            step={900}
            value={salida}
            onChange={(e) => e.target.value && setSalida(e.target.value)}
            className={cn(pf.campo, r.campoDeHora)}
          />
        </div>
      </GrupoDeAjustes>

      {comparadas.length < MIN_COMPARADAS ? (
        <NotaDeRutas>
          {todas.length < MIN_COMPARADAS
            ? `Para comparar hacen falta al menos ${MIN_COMPARADAS} rutas guardadas. Añade alguna en «Mis rutas».`
            : `Elige al menos ${MIN_COMPARADAS} rutas para compararlas.`}
        </NotaDeRutas>
      ) : (
        <>
          {comparadas.some((c) => !c.prevision) && (
            <div className={r.aviso}>
              <TiempoSinCargar />
            </div>
          )}
          <SeccionDeRutas id="comparar-tabla" titulo={`Saliendo a las ${salida}`}>
          <div className={cn(styles.marco, cargando && styles.cargando)} aria-busy={cargando || undefined}>
            <table className={styles.tabla}>
              <caption className="sr-only">Rutas saliendo a las {salida}</caption>
              <thead>
                <tr>
                  <th scope="col">Tiempo</th>
                  <th scope="col">Lluvia</th>
                  <th scope="col">De cara</th>
                  <th scope="col">Temp.</th>
                </tr>
              </thead>
              <tbody>
                {comparadas.map((c, i) => {
                  const s = filas[i];
                  // En el móvil no caben el nombre y los cuatro datos en una fila: el nombre va encima.
                  return (
                    <Fragment key={c.ruta.id}>
                      <tr className={styles.filaNombre}>
                        <th scope="colgroup" colSpan={4} id={`ruta-${c.ruta.id}`}>
                          <Link href={`/rutas/${c.ruta.id}?dia=${fecha}`}>{c.ruta.nombre}</Link>
                          {mejor === i && <span className={styles.mejor}>Mejor</span>}
                        </th>
                      </tr>
                      <tr
                        data-seca={(s && s.lluviaMin === 0) || undefined}
                        data-llueve={(s && s.lluviaMin > 0) || undefined}
                        aria-labelledby={`ruta-${c.ruta.id}`}
                      >
                        {s ? (
                          <>
                            <td>
                              {duracionAlMinuto(s.duracionS)}
                              <span className={styles.sub}>llegada {s.llegada}</span>
                            </td>
                            <td className={s.lluviaMin > 0 ? styles.lluvia : styles.seco}>
                              {s.lluviaMin > 0 ? duracionAlMinuto(s.lluviaMin * 60) : "Seco"}
                            </td>
                            <td>
                              {s.deCaraMin > 0 ? (
                                <span className={styles.viento} data-tipo="de-cara">
                                  {duracionAlMinuto(s.deCaraMin * 60)}
                                </span>
                              ) : (
                                <span className={styles.nada}>—</span>
                              )}
                            </td>
                            <td>{s.resumen.temperaturas ?? "—"}</td>
                          </>
                        ) : (
                          <td colSpan={4} className={styles.nada}>
                            Sin previsión
                          </td>
                        )}
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          </SeccionDeRutas>
        </>
      )}
      <PieDeLaRuta ruta={trazadas ? { origen: "pueblos", enLineaRecta: false } : null} atribucion={atribucion} />
    </GruposDeAjustes>
  );
}
