"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Prose } from "@/components/layout/layouts";
import type { Exigencia } from "@/lib/rutas/exigencia";
import type { DistanciaObjetivo } from "@/lib/rutas/distancia-sesion";

import { interpretarLaBusqueda } from "./acciones-busqueda";
import { BuscadorRutas } from "./buscador-rutas";
import { BuscadorTramos } from "./buscador-tramos";

/**
 * «Al aire libre»: lo que se busca —la sesión de hoy o lo que el atleta
 * escriba— y, debajo, las dos respuestas: la ruta en bucle que mide la sesión
 * entera y los tramos donde caben las series.
 */

export type LoQueSeBusca = {
  origen: "hoy" | "busqueda";
  deporte: "carrera" | "bici" | null;
  objetivo: DistanciaObjetivo | null;
  exigencia: Exigencia | null;
  /** Lo entendido de la frase, en palabras. `null` cuando sale de la sesión. */
  entendido: string | null;
  /** Salida en bici a un puerto. Solo sale del buscador: la sesión no lo dice. */
  puerto?: { nombre: string | null } | null;
};

export function AlAireLibre({
  inicial,
  avisoDeHoy,
}: {
  inicial: LoQueSeBusca | null;
  avisoDeHoy: string | null;
}) {
  const [busca, setBusca] = useState<LoQueSeBusca | null>(inicial);
  const [aviso, setAviso] = useState<string | null>(avisoDeHoy);
  const [vuelta, setVuelta] = useState(0);
  const [pendiente, startTransition] = useTransition();

  // El campo NO es controlado: el texto se lee al enviar. Así lo escrito antes
  // de que la página termine de hidratarse (un móvil lento) no se pierde ni
  // deja el botón apagado.
  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const frase = String(new FormData(e.currentTarget).get("texto") ?? "").trim();
    if (!frase) return;
    startTransition(async () => {
      const r = await interpretarLaBusqueda({ texto: frase });
      if (r.estado === "no-entendida") {
        setAviso("No lo he entendido. Prueba con algo como «6x1000 en llano», «rodaje de 12 km» o «60 km en bici».");
        return;
      }
      setBusca({
        origen: "busqueda",
        deporte: r.deporte ?? busca?.deporte ?? null,
        objetivo: r.objetivo,
        exigencia: r.exigencia,
        entendido: r.entendido,
        puerto: r.puerto,
      });
      setAviso(r.aviso);
      // Una búsqueda nueva empieza de cero: los dos buscadores se remontan.
      setVuelta((v) => v + 1);
    });
  }

  const tipo = busca?.deporte === "bici" ? "riding" : "running";

  return (
    <div className="flex flex-col gap-8">
      {/* Lo que se busca, en una tarjeta de vidrio sobre el cielo. */}
      <form
        onSubmit={enviar}
        className="vidrio flex flex-col gap-2 p-4 sm:max-w-[var(--layout-measure-desc)] sm:p-5"
      >
        <label htmlFor="que-vas-a-hacer" className="text-[length:var(--fs-4-5)] font-extrabold text-[color:var(--color-fg)]">
          ¿Qué vas a hacer?
        </label>
        <div className="flex gap-2">
          <Input
            id="que-vas-a-hacer"
            name="texto"
            placeholder="Ej.: 6x1000 en llano"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={300}
          />
          {/* El principal de la pantalla, con su palabra y en oro (Amanecer):
              un icono gris de lupa junto al campo no se leía como botón. Enter
              también busca. */}
          <Button type="submit" variant="oro" disabled={pendiente} aria-busy={pendiente || undefined} className="shrink-0 lg:h-auto">
            Buscar
          </Button>
        </div>
        {busca && (
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            {busca.origen === "hoy" ? "Tu sesión de hoy" : `Buscando: ${busca.entendido}`}
          </p>
        )}
        {aviso && (
          <p className="text-sm text-[color:var(--color-warning-text)]" role="status">
            {aviso}
          </p>
        )}
      </form>

      {(busca?.objetivo || busca?.puerto?.nombre) && (
        <section className="flex flex-col gap-4" aria-labelledby="la-ruta">
          <h2 id="la-ruta" className="text-[length:var(--fs-6)] font-extrabold text-[color:var(--color-fg)]">
            La ruta
          </h2>
          <BuscadorRutas
            key={`ruta-${vuelta}`}
            objetivo={busca.objetivo}
            tipo={tipo}
            deHoy={busca.origen === "hoy"}
            puerto={busca.puerto ?? null}
          />
        </section>
      )}

      {busca?.exigencia && (
        <section className="flex flex-col gap-4" aria-labelledby="los-tramos">
          <h2 id="los-tramos" className="text-[length:var(--fs-6)] font-extrabold text-[color:var(--color-fg)]">
            Tramos para las series
          </h2>
          <BuscadorTramos key={`tramos-${vuelta}`} exigencia={busca.exigencia} deporte={busca.deporte} />
        </section>
      )}

      {!busca && !aviso && (
        <Prose>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Hoy no tienes carrera ni bici. Escribe arriba lo que vas a hacer y te buscamos la ruta y los
            tramos.
          </p>
        </Prose>
      )}
    </div>
  );
}
