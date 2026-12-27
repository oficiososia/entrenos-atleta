"use client";

import { useMemo, useState } from "react";

import { EnlaceQueViaja } from "@/components/layout/titulo-que-viaja";
import { Compartido, IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import { CampoDeBusqueda } from "@/components/ui/campo-de-busqueda";
import { Casilla } from "@/components/ui/casilla";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import { cn } from "@/lib/utils";

import s from "./preparar-carrera.module.css";

export interface CarreraDelCatalogo {
  id: string;
  nombre: string;
  fecha: string | null;
  fechaLegible: string;
  ciudad: string | null;
  pais: string;
  deporte: string;
  distancia: string | null;
}

const FILTROS = [
  { id: "todas", etiqueta: "Todas", cumple: () => true },
  { id: "marathon", etiqueta: "Maratón", cumple: (c: CarreraDelCatalogo) => c.distancia === "marathon" },
  { id: "half_marathon", etiqueta: "Media", cumple: (c: CarreraDelCatalogo) => c.distancia === "half_marathon" },
  { id: "ironman", etiqueta: "Larga distancia", cumple: (c: CarreraDelCatalogo) => c.distancia === "ironman" },
  { id: "70.3", etiqueta: "Media distancia", cumple: (c: CarreraDelCatalogo) => c.distancia === "70.3" },
  { id: "corta", etiqueta: "Olímpico y sprint", cumple: (c: CarreraDelCatalogo) => c.distancia === "olympic" || c.distancia === "sprint" },
] as const;

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** El catálogo común: buscar por nombre o ciudad y filtrar por distancia. Cada fila lleva al formulario. */
export function ElegirDelCatalogo({ carreras }: { carreras: CarreraDelCatalogo[] }) {
  const [texto, setTexto] = useState("");
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["id"]>("todas");
  const visibles = useMemo(() => {
    const t = sinTildes(texto.trim());
    const f = FILTROS.find((x) => x.id === filtro)!;
    return carreras.filter((c) => f.cumple(c) && (t === "" || sinTildes(`${c.nombre} ${c.ciudad ?? ""} ${c.pais}`).includes(t)));
  }, [carreras, texto, filtro]);

  return (
    <div className="grid gap-3">
      <CampoDeBusqueda valor={texto} alCambiar={setTexto} alBuscar={() => {}} etiqueta="Buscar una carrera" placeholder="Nombre o ciudad" material="vidrio" campo={{ maxLength: 60 }} />
      <DesplazableHorizontal etiqueta="Distancia" anteriores="Ver filtros anteriores" siguientes="Ver más filtros" clasePista={s.filtros}>
        {FILTROS.map((f) => (
          <Casilla key={f.id} activa={filtro === f.id} onClick={() => setFiltro(f.id)}>
            {f.etiqueta}
          </Casilla>
        ))}
      </DesplazableHorizontal>
      {visibles.length === 0 ? (
        <p className={cn("vidrio", s.vacio)}>Ninguna carrera con ese nombre en los próximos meses.</p>
      ) : (
        <ul className={cn("vidrio", s.lista)}>
          {visibles.map((c) => (
            <li key={c.id}>
              <EnlaceQueViaja
                viaja={{ nombre: nombreCompartido.carrera(c.id), texto: c.nombre }}
                href={`/preparar-carrera/nuevo?catalogo=${c.id}`}
                transitionTypes={IR_AL_DETALLE}
                className={cn(s.fila, "pulsable")}
              >
                <Compartido nombre={nombreCompartido.carrera(c.id)}>
                  <span className={s.filaNombre}>{c.nombre}</span>
                </Compartido>
                <span className={s.meta}>
                  {c.fechaLegible}
                  {c.ciudad ? ` · ${c.ciudad}` : ""}
                  {c.pais !== "España" ? ` (${c.pais})` : ""}
                </span>
              </EnlaceQueViaja>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
