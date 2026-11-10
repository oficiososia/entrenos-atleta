"use client";

import { LIMITE_BUSQUEDA_MUNICIPIO } from "@/lib/athlete/limites";
import { useState, useTransition } from "react";

import { CLASE_FILA, CLASE_LISTA, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { CampoDeBusqueda } from "@/components/ui/campo-de-busqueda";
import { cn } from "@/lib/utils";
import type { Localidad } from "@/lib/meteo/localidad";

import { buscarLocalidad } from "./sitios-actions";
import styles from "./vista-del-tiempo.module.css";

/**
 * EL BUSCADOR DE MUNICIPIOS de España (geocoding de Open-Meteo, por la action
 * `buscarLocalidad`): el campo y, debajo, los resultados. UNO para Ajustes
 * (`/ajustes/tiempo`: al elegir, se guarda) y la vista «El tiempo»
 * (`selector-de-sitios.tsx`: al elegir, se mira sin guardar). Qué pasa al
 * elegir lo decide quien lo usa (`alElegir`). Los resultados son la lista de
 * vidrio de Ajustes (`CLASE_LISTA` y `CLASE_FILA` de `lista-de-ajustes.tsx`):
 * la misma pieza en los dos sitios. El campo es la cápsula común
 * (`components/ui/campo-de-busqueda.tsx`); `forma` y `material` se le pasan
 * tal cual (en el panel de sitios, `interior`; sobre el cielo, `vidrio`).
 * Sobre el cielo, el error va en la pastilla roja de la vista (`.error`): el
 * rojo de texto directo sobre el azul no se leía (T-11).
 */
export function BuscadorDeSitios({
  alElegir,
  ocupado = false,
  placeholder = "Buscar un municipio",
  alEscribir,
  forma,
  material,
  enfocar = false,
}: {
  forma?: "pildora" | "interior";
  material?: "superficie" | "vidrio";
  /** Enfoca el campo al aparecer (cuando se abre con un botón). */
  enfocar?: boolean;
  /** Al teclear: quien muestra un error de una acción anterior lo quita (N-10). */
  alEscribir?: () => void;
  alElegir: (l: Localidad) => void;
  ocupado?: boolean;
  placeholder?: string;
}) {
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<Localidad[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buscando, empezar] = useTransition();

  const buscar = () => {
    setError(null);
    // Enter con una sola letra buscaba «V» y respondía «Ningún municipio» (N-10).
    if (texto.trim().length < 2) {
      setResultados(null);
      setError("Escribe al menos 2 letras del municipio.");
      return;
    }
    empezar(async () => {
      const r = await buscarLocalidad({ texto });
      if (r.estado === "ok") setResultados(r.localidades);
      else setError(r.motivo);
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <CampoDeBusqueda
        valor={texto}
        alCambiar={(v) => {
          setTexto(v);
          setError(null);
          alEscribir?.();
        }}
        alBuscar={buscar}
        etiqueta="Buscar un municipio"
        placeholder={placeholder}
        buscando={buscando}
        botonDesactivado={ocupado || texto.trim().length < 2}
        invalido={error != null}
        forma={forma}
        material={material}
        campo={{ maxLength: LIMITE_BUSQUEDA_MUNICIPIO, autoComplete: "address-level2", autoFocus: enfocar }}
      />

      {resultados && (
        <div
          // Dentro de una caja concéntrica (el panel de sitios), la lista sigue su radio interior y no repite la sombra.
          className={cn(CLASE_LISTA, forma === "interior" && "rounded-[var(--radio-interior)] shadow-none")}
          aria-live="polite"
        >
          {resultados.length === 0 ? (
            <p className="px-4 py-3 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">Ningún municipio con ese nombre</p>
          ) : (
            resultados.map((l) => (
              <button
                key={`${l.nombre}|${l.lat}|${l.lon}`}
                type="button"
                className={CLASE_FILA}
                disabled={ocupado}
                onClick={() => {
                  setResultados(null);
                  setTexto("");
                  alElegir(l);
                }}
              >
                <span className={f.texto}>
                  <span className={f.titulo}>{l.nombre}</span>
                  {l.zona && <span className={f.detalle}>{l.zona}</span>}
                </span>
              </button>
            ))
          )}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className={
            material === "vidrio" ? cn(styles.error, "mx-auto text-center") : "text-[length:var(--fs-3)] text-[color:var(--color-danger-text)]"
          }
        >
          {error}
        </p>
      )}
    </div>
  );
}
