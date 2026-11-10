"use client";

import { useState, useTransition } from "react";

import { CampoDeBusqueda } from "@/components/ui/campo-de-busqueda";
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

  // El campo es controlado desde que vive en `<CampoDeBusqueda>` (pulido
  // 9-nov, C-02): la cápsula común lo pide así, y el botón no se apaga por
  // estar vacío (se comprueba al enviar), así que lo escrito antes de hidratar
  // tampoco deja nada bloqueado.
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

  const tipo = busca?.deporte === "bici" ? "riding" : "running";

  return (
    <div className="flex flex-col gap-8">
      {/* Lo que se busca, en una tarjeta de vidrio sobre el cielo. El campo y
          su «Buscar» van en UNA cápsula (`<CampoDeBusqueda>`, pulido 9-nov,
          C-02): antes eran un `<Input>` de 48 y un oro de 44 sueltos, con radios
          6 y 8. En píldora: con el relleno de 16 de la tarjeta, la forma
          `interior` dejaba el «Buscar» en el radio mínimo (6). El ejemplo largo va en la ayuda, no en el placeholder, que
          a 320 se cortaba. */}
      <div className="vidrio relleno-tarjeta flex flex-col gap-2 sm:max-w-[var(--layout-measure-desc)]">
        <label htmlFor="que-vas-a-hacer" className="text-[length:var(--fs-4-5)] font-extrabold text-[color:var(--color-fg)]">
          ¿Qué vas a hacer?
        </label>
        <CampoDeBusqueda
          valor={texto}
          alCambiar={setTexto}
          alBuscar={enviar}
          etiqueta="¿Qué vas a hacer?"
          placeholder="Ej.: 6x1000"
          textoBoton="Buscar"
          buscando={pendiente}
          forma="pildora"
          campo={{ id: "que-vas-a-hacer", name: "texto", autoComplete: "off", maxLength: 300 }}
        />
        <p className="text-sm text-[color:var(--color-fg-muted)]">
          {busca
            ? busca.origen === "hoy"
              ? "Tu sesión de hoy"
              : `Buscando: ${busca.entendido}`
            : "Por ejemplo, «6x1000 en llano» o «60 km en bici»."}
        </p>
        {aviso && (
          <p className="text-sm text-[color:var(--color-warning-text)]" role="status">
            {aviso}
          </p>
        )}
      </div>

      {(busca?.objetivo || busca?.puerto?.nombre) && (
        <section className="flex flex-col gap-4" aria-labelledby="la-ruta">
          <h2 id="la-ruta" className="text-[length:var(--fs-5)] font-extrabold text-[color:var(--color-fg)]">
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
          <h2 id="los-tramos" className="text-[length:var(--fs-5)] font-extrabold text-[color:var(--color-fg)]">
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
