"use client";

import { useState, useTransition, type FormEvent } from "react";

import k from "@/components/cuenta/ajustes.module.css";
import {
  CLASE_LISTA,
  CLASE_PIE,
  CLASE_ROTULO,
  CLASE_SECCION,
  GruposDeAjustes,
  piezasDeFormulario as pf,
} from "@/components/cuenta/lista-de-ajustes";
import { Button } from "@/components/ui/button";
import type { Exigencia } from "@/lib/rutas/exigencia";
import type { DistanciaObjetivo } from "@/lib/rutas/distancia-sesion";
import { cn } from "@/lib/utils";

import { interpretarLaBusqueda } from "./acciones-busqueda";
import { BuscadorRutas } from "./buscador-rutas";
import { BuscadorTramos } from "./buscador-tramos";
import e from "./donde-entrenar.module.css";
import { FILA_QUIETA } from "./piezas";

/**
 * «Al aire libre»: lo que se busca —la sesión de hoy o lo que el atleta
 * escriba— y, debajo, las dos respuestas: la ruta en bucle que mide la sesión
 * entera y los tramos donde caben las series.
 *
 * Con la base de iPhone (23-dic-2026) son listas agrupadas del kit de Ajustes:
 * el buscador es un grupo (el rótulo fuera, el campo como fila con su «Buscar»
 * de texto a la derecha y la ayuda de pie) y cada respuesta, una sección con
 * sus grupos (`buscador-rutas.tsx`, `buscador-tramos.tsx`).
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

  // El campo es controlado y el botón no se apaga por estar vacío (se
  // comprueba al enviar), así que lo escrito antes de hidratar tampoco deja
  // nada bloqueado.
  const [texto, setTexto] = useState("");

  function enviar() {
    const frase = texto.trim();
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

  function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (pendiente) return;
    enviar();
  }

  const tipo = busca?.deporte === "bici" ? "riding" : "running";

  return (
    <GruposDeAjustes>
      {/* Lo que se busca: el rótulo fuera (es la etiqueta del campo), el campo
          como fila y «Buscar» a su derecha, de texto. El ejemplo largo va en
          el pie, no en el placeholder, que a 320 se cortaba. */}
      <section className={k.grupo} aria-labelledby="que-vas-a-hacer-rotulo">
        <h2 id="que-vas-a-hacer-rotulo" className={CLASE_ROTULO}>
          <label htmlFor="que-vas-a-hacer">¿Qué vas a hacer?</label>
        </h2>
        <form role="search" onSubmit={alEnviar} className={CLASE_LISTA}>
          <div className={cn(FILA_QUIETA, e.filaDelCampo)}>
            <input
              id="que-vas-a-hacer"
              name="texto"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCapitalize="none"
              maxLength={300}
              value={texto}
              onChange={(evento) => setTexto(evento.target.value)}
              placeholder="Ej.: 6x1000"
              aria-describedby="que-vas-a-hacer-ayuda"
              data-izquierda=""
              className={cn(pf.campo, e.campoDeBusqueda)}
            />
            <Button type="submit" variant="ghost" size="sm" loading={pendiente} className={e.botonDeTexto}>
              Buscar
            </Button>
          </div>
        </form>
        <p id="que-vas-a-hacer-ayuda" className={CLASE_PIE}>
          {busca
            ? busca.origen === "hoy"
              ? "Tu sesión de hoy"
              : `Buscando: ${busca.entendido}`
            : aviso
              ? "Por ejemplo, «6x1000 en llano» o «60 km en bici»."
              : // Una sola pista (21-dic-2026): antes iban el ejemplo aquí y,
                // más abajo, «Hoy no tienes carrera ni bici…» en otro párrafo.
                "Hoy no tienes carrera ni bici. Escribe lo que vas a hacer, por ejemplo «6x1000 en llano» o «60 km en bici»."}
        </p>
        {aviso && (
          <p className={cn(CLASE_PIE, e.aviso)} role="status">
            {aviso}
          </p>
        )}
      </section>

      {(busca?.objetivo || busca?.puerto?.nombre) && (
        <section className="min-w-0" aria-labelledby="la-ruta">
          <h2 id="la-ruta" className={CLASE_SECCION}>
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
        <section className="min-w-0" aria-labelledby="los-tramos">
          <h2 id="los-tramos" className={CLASE_SECCION}>
            Tramos para las series
          </h2>
          <BuscadorTramos key={`tramos-${vuelta}`} exigencia={busca.exigencia} deporte={busca.deporte} />
        </section>
      )}
    </GruposDeAjustes>
  );
}
