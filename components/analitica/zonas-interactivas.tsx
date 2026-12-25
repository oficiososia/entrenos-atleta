"use client";

/**
 * EL TIEMPO EN CADA ZONA de pulso, con el deporte en un selector (Todo, Bici,
 * Carrera). Las tres vistas llegan juntas: cambiar es instantáneo, con un
 * fundido. Cada barra lleva su nombre, sus horas y su tanto por ciento, así que
 * el color no es lo único que la distingue.
 */
import { useId, useState, type CSSProperties } from "react";

import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { CambioDeContenido } from "@/components/layout/transiciones";
import s from "./analitica.module.css";

export interface VistaDeZonas {
  id: "all" | "ciclismo" | "carrera";
  etiqueta: string;
  /** «14 h 20», o `null` sin pulso registrado. */
  total: string | null;
  suave: number;
  sesiones: number;
  zonas: { z: number; nombre: string; pct: number; tiempo: string }[];
}

export function ZonasInteractivas({ vistas, dias }: { vistas: readonly VistaDeZonas[]; dias: number }) {
  const [id, setId] = useState<VistaDeZonas["id"]>("all");
  const idPanel = `zonas${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const v = vistas.find((x) => x.id === id)!;
  const max = Math.max(...v.zonas.map((z) => z.pct), 1);

  return (
    <>
      <SelectorSegmentado
        opciones={vistas.map((x) => ({ id: x.id, etiqueta: x.etiqueta }))}
        valor={id}
        onCambio={setId}
        etiqueta="Deporte"
        idPanel={idPanel}
        className={s.selector}
      />
      <CambioDeContenido clave={id} nombre={`${idPanel}-vista`}>
        <div id={`${idPanel}-${id}`} role="tabpanel" aria-labelledby={`${idPanel}-tab-${id}`} className={s.detalle}>
          {v.total == null ? (
            <div className={s.tarjeta}>
              <p className={s.vacio}>
                <b>Sin pulso en {dias} días</b>
                Cuando registres entrenos con pulsómetro, aquí verás cuánto tiempo pasas en cada zona.
              </p>
            </div>
          ) : (
            <>
              <div className={s.tarjeta}>
                <p className={s.cifra}>
                  <b>{v.suave}&nbsp;%</b>
                  <span>en suave</span>
                </p>
                <p className={s.frase}>
                  Zonas 1 y 2, de {v.total} con pulso en los últimos {dias} días ({v.sesiones}{" "}
                  {v.sesiones === 1 ? "sesión" : "sesiones"}).
                </p>
              </div>
              <div className={s.tarjeta}>
                <h2 className={s.subtitulo}>Tiempo en cada zona</h2>
                <ul className={s.zonas}>
                  {v.zonas.map((z) => (
                    <li key={z.z} className={s.zona}>
                      <b>
                        Z{z.z}
                        <small>{z.nombre}</small>
                      </b>
                      <span>
                        {z.tiempo}
                        <small>{Math.round(z.pct)}&nbsp;%</small>
                      </span>
                      <i data-trazo="barra" style={{ "--w": `${(z.pct / max) * 100}%`, "--c": `var(--zone-z${z.z})` } as CSSProperties} />
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </CambioDeContenido>
    </>
  );
}
