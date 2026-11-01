"use client";

import { useState } from "react";
import Link from "next/link";
import { Columns3, LocateFixed, Plus, Search, Star, X } from "lucide-react";

import type { Localidad } from "@/lib/meteo/localidad";
import type { CabeceraDeLaVista, SitioDeLaVista } from "@/lib/meteo/vista-del-tiempo";
import { cn } from "@/lib/utils";

import { BuscadorDeSitios } from "./buscador-de-sitios";
import styles from "./tiempo.module.css";

/**
 * EL SELECTOR DE SITIOS de la vista «El tiempo» (`vista-del-tiempo.tsx`): una
 * fila de fichas con los sitios guardados (el principal primero, con su
 * estrella; delante, «Donde estás» si el permiso de ubicación está activo), el
 * buscador de cualquier municipio y «Comparar» (la tabla de una ruta). Elegir
 * un sitio lo abre SIN salir de la pantalla (`alAbrir`, que llama a la action
 * `abrirSitio`); cada ficha es además un enlace a `?sitio=<id>`, que es lo que
 * abre con modificadores. Las coordenadas nunca van en la URL.
 *
 * `AccionesDelSitio`: lo que se puede hacer con el sitio que se está viendo
 * —«Guardar» (el buscado, si hay hueco), «Principal» y «Quitar» (un guardado
 * que NO es el principal: el principal se cambia o se quita en Ajustes, no a
 * un toque desde aquí; y quitar se puede deshacer)—, en botones de icono junto
 * a su nombre, en la cabecera del día.
 * «Hoy» y el calendario siguen con el principal.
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
  ocupado,
  alAbrir,
}: {
  fecha: string;
  sitios: readonly SitioDeLaVista[];
  viendo: Viendo;
  /** El permiso de ubicación está activo y el tiempo de siempre es el de donde está. */
  dispositivo: boolean;
  ocupado: boolean;
  alAbrir: (peticion: { sitio: string | null } | { buscado: Localidad }) => void;
}) {
  const [buscar, setBuscar] = useState(false);

  return (
    <section className="flex flex-col gap-3" aria-label="Sitio">
      <nav className={styles.chips} aria-label="Tus sitios">
        {dispositivo && (
          <Link
            href={`/tiempo/${fecha}`}
            scroll={false}
            prefetch={false}
            className={cn("pulsable", styles.chip)}
            aria-current={viendo.origen === "dispositivo" ? "location" : undefined}
            onClick={(ev) => enLaPantalla(ev, () => alAbrir({ sitio: null }))}
          >
            <LocateFixed className={styles.chipEstrella} aria-hidden />
            Donde estás
          </Link>
        )}
        {sitios.map((s) => (
          <Link
            key={s.id}
            href={`/tiempo/${fecha}?sitio=${s.id}`}
            scroll={false}
            prefetch={false}
            className={cn("pulsable", styles.chip)}
            aria-current={viendo.id === s.id ? "location" : undefined}
            aria-label={s.principal ? `${s.nombre}, tu sitio principal` : s.nombre}
            onClick={(ev) => enLaPantalla(ev, () => alAbrir({ sitio: s.id }))}
          >
            {s.principal && <Star className={cn(styles.chipEstrella, "fill-current")} aria-hidden />}
            {s.nombre}
          </Link>
        ))}
        {viendo.origen === "buscado" && (
          <span className={styles.chip} aria-current="location">
            <Search className={styles.chipEstrella} aria-hidden />
            {viendo.nombre}
          </span>
        )}
        <button
          type="button"
          className={cn("pulsable", styles.chip, styles.chipSuave, styles.chipIcono)}
          aria-expanded={buscar}
          aria-label="Buscar otro sitio"
          onClick={() => setBuscar((b) => !b)}
        >
          <Search className={styles.chipEstrella} aria-hidden />
        </button>
        <Link href={`/tiempo/comparar/${fecha}`} className={cn("pulsable", styles.chip, styles.chipSuave)}>
          <Columns3 className={styles.chipEstrella} aria-hidden />
          Comparar
        </Link>
      </nav>

      {buscar && (
        <BuscadorDeSitios
          ocupado={ocupado}
          alElegir={(l) => {
            setBuscar(false);
            alAbrir({ buscado: l });
          }}
        />
      )}
    </section>
  );
}

export function AccionesDelSitio({
  viendo,
  hayHueco,
  ocupado,
  alGuardar,
  alHacerPrincipal,
  alQuitar,
}: {
  viendo: Viendo;
  hayHueco: boolean;
  ocupado: boolean;
  alGuardar: () => void;
  alHacerPrincipal: () => void;
  alQuitar: () => void;
}) {
  const guardado = (viendo.origen === "principal" || viendo.origen === "guardado") && viendo.id != null;
  return (
    <div className={styles.accionesDelSitio}>
      {viendo.origen === "buscado" && hayHueco && (
        <button type="button" className={cn("pulsable", styles.accion)} disabled={ocupado} onClick={alGuardar}>
          <Plus className={styles.accionIcono} aria-hidden />
          Guardar
        </button>
      )}
      {guardado && viendo.origen !== "principal" && (
        <button
          type="button"
          className={cn("pulsable", styles.accion)}
          disabled={ocupado}
          aria-label={`Hacer ${viendo.nombre} tu sitio principal`}
          onClick={alHacerPrincipal}
        >
          <Star className={styles.accionIcono} aria-hidden />
        </button>
      )}
      {guardado && viendo.origen !== "principal" && (
        <button
          type="button"
          className={cn("pulsable", styles.accion)}
          disabled={ocupado}
          aria-label={`Quitar ${viendo.nombre} de tus sitios`}
          onClick={alQuitar}
        >
          <X className={styles.accionIcono} aria-hidden />
        </button>
      )}
    </div>
  );
}
