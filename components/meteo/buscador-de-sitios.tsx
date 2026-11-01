"use client";

import { useState, useTransition } from "react";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Localidad } from "@/lib/meteo/localidad";

import { buscarLocalidad } from "./sitios-actions";

/** La lista agrupada de Nexo: radio 10, borde, filas separadas por un filete. */
export const LISTA_DE_SITIOS =
  "overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)]";
const FILA =
  "flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]";

/**
 * EL BUSCADOR DE MUNICIPIOS de España (geocoding de Open-Meteo, por la action
 * `buscarLocalidad`): el campo y, debajo, los resultados. UNO para Ajustes
 * (`/ajustes/tiempo`: al elegir, se guarda) y la vista «El tiempo»
 * (`selector-de-sitios.tsx`: al elegir, se mira sin guardar). Qué pasa al
 * elegir lo decide quien lo usa (`alElegir`).
 */
export function BuscadorDeSitios({
  alElegir,
  ocupado = false,
  placeholder = "Buscar un municipio",
}: {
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
          onChange={(e) => setTexto(e.target.value)}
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
        <div className={LISTA_DE_SITIOS} aria-live="polite">
          {resultados.length === 0 ? (
            <p className="px-4 py-3 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">Ningún municipio con ese nombre</p>
          ) : (
            resultados.map((l) => (
              <button
                key={`${l.nombre}|${l.lat}|${l.lon}`}
                type="button"
                className={FILA}
                disabled={ocupado}
                onClick={() => {
                  setResultados(null);
                  setTexto("");
                  alElegir(l);
                }}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">{l.nombre}</span>
                  {l.zona && <span className="text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">{l.zona}</span>}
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
