"use client";

import { LIMITE_BUSQUEDA_MUNICIPIO } from "@/lib/athlete/limites";
import { useId, useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";

import k from "@/components/cuenta/ajustes.module.css";
import v from "@/components/cuenta/subpantallas.module.css";
import { CLASE_FILA, CLASE_LISTA, piezasDeFila as f, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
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
 *
 * `variante="filas"` (23-dic-2026, Ajustes con la base de iPhone): para ir
 * DENTRO de la tarjeta de un grupo de `/ajustes/tiempo`. No pinta caja propia:
 * devuelve filas sueltas (el campo como fila, con su lupa y «Buscar» en la
 * tinta del acento; cada resultado, una fila; el aviso, otra), que la tarjeta
 * separa con sus filetes. La lógica es la misma. Las otras tres pantallas que
 * lo usan (El tiempo y el comparador) siguen con la cápsula; «Nueva ruta» usa ya las filas.
 */
export function BuscadorDeSitios({
  alElegir,
  ocupado = false,
  placeholder = "Buscar un municipio",
  alEscribir,
  forma,
  material,
  enfocar = false,
  variante = "capsula",
  idDelCampo,
}: {
  /** `filas`: sin caja propia, para ir dentro de la tarjeta de un grupo de Ajustes. */
  variante?: "capsula" | "filas";
  /** El `id` del campo (solo `filas`): quien lo pinta puede llevarle el foco. */
  idDelCampo?: string;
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

  const idPropio = useId();

  if (variante === "filas") {
    const id = idDelCampo ?? `${idPropio}-campo`;
    const apagado = ocupado || texto.trim().length < 2;
    return (
      <>
        <form
          role="search"
          className={k.fila}
          onSubmit={(e) => {
            e.preventDefault();
            if (!buscando) buscar();
          }}
        >
          <Search className={v.lupa} aria-hidden />
          <label htmlFor={id} className="sr-only">
            Buscar un municipio
          </label>
          <input
            id={id}
            type="search"
            enterKeyHint="search"
            inputMode="search"
            autoComplete="address-level2"
            autoCorrect="off"
            spellCheck={false}
            maxLength={LIMITE_BUSQUEDA_MUNICIPIO}
            autoFocus={enfocar}
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setError(null);
              alEscribir?.();
            }}
            placeholder={placeholder}
            aria-invalid={error != null || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            data-izquierda=""
            className={cn(pf.campo, v.busqueda)}
          />
          {/* Apagado no es desactivado: Enter y el toque siguen llegando a
              `buscar`, que explica lo de las dos letras (como la cápsula). */}
          <button
            type="submit"
            className={cn(v.buscar, "pulsable")}
            aria-label={buscando ? "Buscando" : undefined}
            aria-busy={buscando || undefined}
            disabled={buscando}
            aria-disabled={(!buscando && apagado) || undefined}
          >
            {buscando ? <Loader2 className={cn(v.giro, "animate-spin")} aria-hidden /> : "Buscar"}
          </button>
          <span role="status" className="sr-only">
            {buscando
              ? "Buscando…"
              : resultados
                ? resultados.length === 0
                  ? "Ningún municipio con ese nombre"
                  : `${resultados.length} ${resultados.length === 1 ? "municipio" : "municipios"}`
                : ""}
          </span>
        </form>

        {error ? (
          <p id={`${id}-error`} role="alert" className={v.nota} data-tono="error">
            {error}
          </p>
        ) : null}

        {resultados?.length === 0 ? <p className={v.nota}>Ningún municipio con ese nombre. Prueba con otro o con el de al lado.</p> : null}

        {resultados?.map((l) => (
          <button
            key={`${l.nombre}|${l.lat}|${l.lon}`}
            type="button"
            className={cn(CLASE_FILA, "cursor-pointer disabled:cursor-default disabled:opacity-50")}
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
        ))}
      </>
    );
  }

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
