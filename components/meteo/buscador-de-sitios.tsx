"use client";

import { LIMITE_BUSQUEDA_MUNICIPIO } from "@/lib/athlete/limites";
import { useState, useTransition } from "react";
import { Search } from "lucide-react";

import { CLASE_FILA, CLASE_LISTA, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Localidad } from "@/lib/meteo/localidad";

import { buscarLocalidad } from "./sitios-actions";

/**
 * EL BUSCADOR DE MUNICIPIOS de España (geocoding de Open-Meteo, por la action
 * `buscarLocalidad`): el campo y, debajo, los resultados. UNO para Ajustes
 * (`/ajustes/tiempo`: al elegir, se guarda) y la vista «El tiempo»
 * (`selector-de-sitios.tsx`: al elegir, se mira sin guardar). Qué pasa al
 * elegir lo decide quien lo usa (`alElegir`). Los resultados son la lista de
 * vidrio de Ajustes (`CLASE_LISTA` y `CLASE_FILA` de `lista-de-ajustes.tsx`):
 * la misma pieza en los dos sitios.
 */
export function BuscadorDeSitios({
  alElegir,
  ocupado = false,
  placeholder = "Buscar un municipio",
  alEscribir,
}: {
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

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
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
      <form onSubmit={buscar} className="flex gap-2" role="search">
        <Input
          type="search"
          value={texto}
          maxLength={LIMITE_BUSQUEDA_MUNICIPIO}
          onChange={(e) => {
            setTexto(e.target.value);
            setError(null);
            alEscribir?.();
          }}
          placeholder={placeholder}
          aria-label="Buscar un municipio"
          autoComplete="address-level2"
          enterKeyHint="search"
        />
        <Button
          type="submit"
          variant="outline"
          size="icon"
          aria-label="Buscar"
          loading={buscando}
          disabled={ocupado || texto.trim().length < 2}
        >
          {!buscando && <Search className="size-4" aria-hidden />}
        </Button>
      </form>

      {resultados && (
        <div className={CLASE_LISTA} aria-live="polite">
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
        <p role="alert" className="text-[length:var(--fs-3)] text-[color:var(--color-danger-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
