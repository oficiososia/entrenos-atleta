"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, X } from "lucide-react";

import { MAX_COMPARADOS, MIN_COMPARADOS, type Comparativa } from "@/lib/meteo/comparativa";
import { etiquetasDelDia } from "@/lib/meteo/vista-del-dia";
import { cn } from "@/lib/utils";

import { TiempoSinCargar } from "./aviso-del-tiempo";
import { BuscadorDeSitios } from "./buscador-de-sitios";
import { PieDelTiempo } from "./pie-del-tiempo";
import { TablaComparativa } from "./tabla-comparativa";
import { compararSitios } from "./tiempo-actions";
import styles from "./tiempo.module.css";

/**
 * EL COMPARADOR DE UNA RUTA (`/tiempo/comparar/[fecha]`): eliges de 2 a 4
 * sitios —los guardados con un toque, o cualquier municipio con el buscador—
 * y un día de la previsión, y la tabla dice dónde y cuándo llueve. La primera
 * tabla llega hecha del servidor; al cambiar algo se pide otra con la action
 * `compararSitios` (UNA llamada a Open-Meteo para todos los sitios). Los sitios
 * viajan en el CUERPO de la action, nunca en la URL; en la URL solo va el día.
 */

export interface SitioComparable {
  clave: string;
  nombre: string;
  lat: number;
  lon: number;
  guardado: boolean;
}

export function Comparador({
  guardados,
  fechas,
  fechaInicial,
  seleccionInicial,
  inicial,
  atribucion,
}: {
  guardados: readonly SitioComparable[];
  /** Los siete días de la previsión, desde hoy. */
  fechas: readonly string[];
  fechaInicial: string;
  seleccionInicial: readonly SitioComparable[];
  inicial: { estado: "ok"; comparativa: Comparativa } | { estado: "error" } | null;
  atribucion: string;
}) {
  const [fecha, setFecha] = useState(fechaInicial);
  const [seleccion, setSeleccion] = useState<SitioComparable[]>([...seleccionInicial]);
  const [tabla, setTabla] = useState(inicial);
  const [cargando, empezar] = useTransition();
  const primera = useRef(true);

  useEffect(() => {
    // La primera tabla ya llegó del servidor.
    if (primera.current) {
      primera.current = false;
      return;
    }
    // Con menos de dos no se pide nada (la pantalla ya lo dice).
    if (seleccion.length < MIN_COMPARADOS) return;
    empezar(async () => {
      setTabla(await compararSitios({ fecha, sitios: seleccion.map(({ nombre, lat, lon }) => ({ nombre, lat, lon })) }));
    });
  }, [fecha, seleccion]);

  const elegirDia = (f: string) => {
    setFecha(f);
    // El día sí va en la URL (no lleva nada privado) y recargar lo respeta; sin
    // navegar: la tabla la pide la action, no la página.
    window.history.replaceState(null, "", `/tiempo/comparar/${f}`);
  };

  const alternar = (s: SitioComparable) =>
    setSeleccion((sel) =>
      sel.some((x) => x.clave === s.clave)
        ? sel.filter((x) => x.clave !== s.clave)
        : sel.length < MAX_COMPARADOS
          ? [...sel, s]
          : sel,
    );

  const lleno = seleccion.length >= MAX_COMPARADOS;
  const buscados = seleccion.filter((s) => !s.guardado);

  return (
    <div className={styles.compara}>
      <nav className={styles.chipsDias} aria-label="Día">
        {fechas.map((f) => {
          const e = etiquetasDelDia(f);
          return (
            <button
              key={f}
              type="button"
              className={cn("pulsable", styles.chip)}
              aria-pressed={f === fecha}
              aria-label={e.larga}
              onClick={() => elegirDia(f)}
            >
              {e.corta}
            </button>
          );
        })}
      </nav>

      <section className="flex flex-col gap-3" aria-label="Sitios de la ruta">
        <div className={styles.chips}>
          {guardados.map((s) => {
            const dentro = seleccion.some((x) => x.clave === s.clave);
            return (
              <button
                key={s.clave}
                type="button"
                className={cn("pulsable", styles.chip)}
                aria-pressed={dentro}
                disabled={!dentro && lleno}
                onClick={() => alternar(s)}
              >
                {dentro && <Check className="size-3.5" aria-hidden />}
                {s.nombre}
              </button>
            );
          })}
          {buscados.map((s) => (
            <button
              key={s.clave}
              type="button"
              className={cn("pulsable", styles.chip)}
              aria-pressed
              aria-label={`Quitar ${s.nombre} de la ruta`}
              onClick={() => alternar(s)}
            >
              {s.nombre}
              <X className="size-3.5" aria-hidden />
            </button>
          ))}
        </div>
        {!lleno && (
          <BuscadorDeSitios
            placeholder="Añadir un municipio"
            alElegir={(l) =>
              alternar({ clave: `b:${l.lat},${l.lon}`, nombre: l.nombre, lat: l.lat, lon: l.lon, guardado: false })
            }
          />
        )}
      </section>

      {seleccion.length < MIN_COMPARADOS ? (
        <p className={styles.comparaAviso}>Elige al menos {MIN_COMPARADOS} sitios</p>
      ) : tabla?.estado === "error" ? (
        <TiempoSinCargar />
      ) : tabla ? (
        <div className={cn(styles.comparaTabla, cargando && styles.cargando)} aria-busy={cargando || undefined}>
          <TablaComparativa c={tabla.comparativa} titulo={`Comparativa del ${etiquetasDelDia(fecha).larga}`} />
          <PieDelTiempo sitio={seleccion.map((s) => s.nombre).join(" · ")} atribucion={atribucion} />
        </div>
      ) : (
        <div className={`esqueleto ${styles.esperandoDias}`} aria-hidden />
      )}
    </div>
  );
}
