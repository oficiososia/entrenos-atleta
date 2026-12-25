"use client";

import { useId, useState, type ReactNode } from "react";

import { CambioDeContenido } from "@/components/layout/transiciones";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";

import s from "./ficha.module.css";

const OPCIONES = [
  { id: "fuera", etiqueta: "Fuera" },
  { id: "rodillo", etiqueta: "Rodillo" },
] as const;

/**
 * «Fuera / Rodillo» de la sesión de bici: la misma sesión como la escribió el
 * entrenador o pasada a rodillo. Solo se monta con la bandera
 * `RODILLO_EN_LA_FICHA` encendida (`lib/detalle-sesion/banderas.ts`). El
 * cambio es un fundido (`CambioDeContenido`), sin desplazar nada.
 */
export function FueraORodillo({ fuera, rodillo }: { fuera: ReactNode; rodillo: ReactNode }) {
  const [donde, setDonde] = useState<(typeof OPCIONES)[number]["id"]>("fuera");
  const panel = useId();
  return (
    <>
      <SelectorSegmentado opciones={OPCIONES} valor={donde} onCambio={setDonde} etiqueta="Dónde vas a hacerla" idPanel={panel} />
      <div id={`${panel}-${donde}`} role="tabpanel" className={s.bloque}>
        <CambioDeContenido clave={donde} nombre="fuera-o-rodillo">
          <div>{donde === "fuera" ? fuera : rodillo}</div>
        </CambioDeContenido>
      </div>
    </>
  );
}
