"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, LocateFixed, Navigation, Plus, Star, X } from "lucide-react";

import type { Localidad } from "@/lib/meteo/localidad";
import type { CabeceraDeLaVista, SitioDeLaVista } from "@/lib/meteo/vista-del-tiempo";
import { cn } from "@/lib/utils";

import { BuscadorDeSitios } from "./buscador-de-sitios";
import styles from "./vista-del-tiempo.module.css";

/**
 * EL SELECTOR DE SITIOS de la vista «El tiempo» (`vista-del-tiempo.tsx`),
 * DISCRETO como en las apps del tiempo (encargo 6, 2-nov-2026: «el nombre del
 * sitio con un chevron que abre la lista + buscar», no una fila de fichas).
 * Es el titular de la pantalla (`<h1>`): el nombre del sitio que se ve y su
 * chevron. Al tocarlo se despliega debajo la lista —«Donde estás» si el permiso
 * de ubicación está activo, los sitios guardados con el principal marcado—, el
 * buscador de cualquier municipio y lo que se puede hacer con el que se ve:
 * «Guardar» (el buscado, si hay hueco), «Hacer principal» y «Quitar» (un
 * guardado que NO es el principal: el principal se cambia o se quita en
 * Ajustes; quitar se puede deshacer). Escape o tocar fuera lo cierran.
 *
 * Elegir un sitio lo abre SIN salir de la pantalla (`alAbrir`, que llama a la
 * action `abrirSitio`); cada fila es además un enlace a `?sitio=<id>`, que es
 * lo que abre con modificadores. Las coordenadas nunca van en la URL. «Hoy» y
 * el calendario siguen con el principal.
 */

type Viendo = CabeceraDeLaVista["viendo"];

/** Un clic normal se queda en la pantalla; con modificadores, el enlace de siempre. */
function enLaPantalla(ev: React.MouseEvent, hacer: () => void) {
  if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
  ev.preventDefault();
  hacer();
}

export function SelectorDeSitios({
  fecha,
  sitios,
  viendo,
  dispositivo,
  hayHueco,
  ocupado,
  alAbrir,
  alGuardar,
  alHacerPrincipal,
  alQuitar,
}: {
  fecha: string;
  sitios: readonly SitioDeLaVista[];
  viendo: Viendo;
  /** El permiso de ubicación está activo y el tiempo de siempre es el de donde está. */
  dispositivo: boolean;
  hayHueco: boolean;
  ocupado: boolean;
  alAbrir: (peticion: { sitio: string | null } | { buscado: Localidad }) => void;
  alGuardar: () => void;
  alHacerPrincipal: () => void;
  alQuitar: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (ev: PointerEvent) => {
      if (caja.current && !caja.current.contains(ev.target as Node)) setAbierto(false);
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      setAbierto(false);
      boton.current?.focus();
    };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  const elegir = (peticion: { sitio: string | null } | { buscado: Localidad }) => {
    setAbierto(false);
    alAbrir(peticion);
  };
  const guardado = (viendo.origen === "principal" || viendo.origen === "guardado") && viendo.id != null;
  const principal = viendo.origen === "principal";

  return (
    <div ref={caja} className={styles.sitio}>
      <h1 className={styles.sitioTitular}>
        <button
          ref={boton}
          type="button"
          className={cn("pulsable", styles.sitioBoton)}
          aria-expanded={abierto}
          aria-controls={id}
          onClick={() => setAbierto((a) => !a)}
        >
          {viendo.origen === "dispositivo" && <Navigation className={styles.sitioMarca} aria-hidden />}
          {viendo.nombre}
          {principal && <span className="sr-only">, tu sitio principal</span>}
          <span className="sr-only">. Cambiar de sitio</span>
          <ChevronDown className={styles.sitioChevron} data-abierto={abierto || undefined} aria-hidden />
        </button>
      </h1>

      {viendo.origen === "buscado" && hayHueco && !abierto && (
        <button
          type="button"
          className={cn("pulsable vidrio-pastilla", styles.boton, styles.guardarRapido)}
          disabled={ocupado}
          onClick={alGuardar}
        >
          <Plus className={styles.botonIcono} aria-hidden />
          Guardar en tus sitios
        </button>
      )}

      {abierto && (
        <div id={id} className={cn("vidrio concentrica", styles.panel)} role="region" aria-label="Tus sitios">
          <ul className={styles.panelLista}>
            {dispositivo && (
              <li>
                <Link
                  href={`/tiempo/${fecha}`}
                  scroll={false}
                  prefetch={false}
                  className={cn("pulsable", styles.panelFila)}
                  aria-current={viendo.origen === "dispositivo" ? "location" : undefined}
                  onClick={(ev) => enLaPantalla(ev, () => elegir({ sitio: null }))}
                >
                  <LocateFixed className={styles.panelIcono} aria-hidden />
                  <span className={styles.panelNombre}>Donde estás</span>
                  {viendo.origen === "dispositivo" && <Check className={styles.panelVisto} aria-hidden />}
                </Link>
              </li>
            )}
            {sitios.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/tiempo/${fecha}?sitio=${s.id}`}
                  scroll={false}
                  prefetch={false}
                  className={cn("pulsable", styles.panelFila)}
                  aria-current={viendo.id === s.id ? "location" : undefined}
                  aria-label={s.principal ? `${s.nombre}, tu sitio principal` : s.nombre}
                  onClick={(ev) => enLaPantalla(ev, () => elegir({ sitio: s.id }))}
                >
                  <Star className={cn(styles.panelIcono, s.principal && styles.panelEstrella)} aria-hidden />
                  <span className={styles.panelNombre}>{s.nombre}</span>
                  {viendo.id === s.id && <Check className={styles.panelVisto} aria-hidden />}
                </Link>
              </li>
            ))}
            {viendo.origen === "buscado" && (
              <li className={styles.panelFila} aria-current="location">
                <Navigation className={styles.panelIcono} aria-hidden />
                <span className={styles.panelNombre}>{viendo.nombre}</span>
                <Check className={styles.panelVisto} aria-hidden />
              </li>
            )}
          </ul>

          {(viendo.origen === "buscado" && hayHueco) || (guardado && !principal) ? (
            <div className={styles.panelAcciones}>
              {viendo.origen === "buscado" && hayHueco && (
                <button type="button" className={cn("pulsable", styles.panelAccion)} disabled={ocupado} onClick={alGuardar}>
                  <Plus className={styles.panelAccionIcono} aria-hidden />
                  Guardar {viendo.nombre}
                </button>
              )}
              {guardado && !principal && (
                <button type="button" className={cn("pulsable", styles.panelAccion)} disabled={ocupado} onClick={alHacerPrincipal}>
                  <Star className={styles.panelAccionIcono} aria-hidden />
                  Hacer principal
                </button>
              )}
              {guardado && !principal && (
                <button
                  type="button"
                  className={cn("pulsable", styles.panelAccion)}
                  disabled={ocupado}
                  aria-label={`Quitar ${viendo.nombre} de tus sitios`}
                  onClick={alQuitar}
                >
                  <X className={styles.panelAccionIcono} aria-hidden />
                  Quitar
                </button>
              )}
            </div>
          ) : null}

          <BuscadorDeSitios forma="interior" ocupado={ocupado} alElegir={(l) => elegir({ buscado: l })} />
        </div>
      )}
    </div>
  );
}
