"use client";

import { useId, useState } from "react";

import { SelectorSegmentado } from "@/components/ui/selector-segmentado";

import s from "./ficha.module.css";

export interface FilaDeZona {
  /** «Z4»: siempre escrita, para que el color no sea la única pista. */
  zona: string;
  /** «24 min» */
  tiempo: string;
  /** 0–100, sobre la zona con más tiempo (la barra más larga llena la fila). */
  ancho: number;
  /** % del total, para el lector de pantalla. */
  pct: number;
  /** Relleno de la barra y tinta de la etiqueta (variables de la paleta de zonas). */
  color: string;
  tinta: string;
}

type Medida = "potencia" | "pulso";

/**
 * EL TIEMPO EN ZONAS: una fila por zona con su etiqueta («Z4», en la tinta de
 * la zona), su barra (sin carril de fondo: la más larga llena la fila) y sus
 * minutos. Con potencia y pulso, un selector
 * segmentado elige cuál se ve; con una sola medida no hay selector.
 */
export function ZonasDeLaFicha({ potencia, pulso }: { potencia: FilaDeZona[] | null; pulso: FilaDeZona[] | null }) {
  const [medida, setMedida] = useState<Medida>(potencia ? "potencia" : "pulso");
  const idPanel = useId();
  const filas = (medida === "potencia" ? potencia : pulso) ?? potencia ?? pulso;
  if (!filas) return null;
  const nombre = filas === potencia ? "potencia" : "pulso";
  const conSelector = !!potencia && !!pulso;
  return (
    <div className={s.zonas}>
      {conSelector ? (
        <SelectorSegmentado<Medida>
          opciones={[
            { id: "potencia", etiqueta: "Potencia" },
            { id: "pulso", etiqueta: "Pulso" },
          ]}
          valor={medida}
          onCambio={setMedida}
          etiqueta="Medida de las zonas"
          idPanel={idPanel}
          className={s.selectorDeZonas}
        />
      ) : null}
      <ul
        className={s.filasDeZona}
        aria-label={`Tiempo en cada zona de ${nombre}`}
        {...(conSelector ? { id: `${idPanel}-${medida}`, role: "tabpanel", "aria-labelledby": `${idPanel}-tab-${medida}` } : {})}
      >
        {filas.map((f) => (
          <li key={f.zona} className={s.filaDeZona}>
            <b style={{ color: f.tinta }}>{f.zona}</b>
            <span className={s.barraDeZona} aria-hidden>
              <i style={{ width: `${f.ancho}%`, background: f.color }} data-trazo="barra" />
            </span>
            <span className={s.tiempoDeZona}>
              {f.tiempo}
              <span className="sr-only">, {f.pct} %</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
