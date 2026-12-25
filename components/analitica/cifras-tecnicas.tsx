"use client";

/**
 * LAS CIFRAS TÉCNICAS del modelo de potencia, a un toque: la pantalla dice el
 * modelo en llano («252 W: lo que puedes sostener unos 40–60 min») y quien
 * quiera CP, W′, mFTP y R² los tiene en esta hoja, cada uno con su porqué.
 */
import { useState } from "react";

import { Sheet, SheetAcciones, SheetTitulo } from "@/components/ui/sheet";
import { buttonClassName } from "@/components/ui/button-clases";
import s from "./analitica.module.css";

export interface CifraTecnica {
  nombre: string;
  valor: string;
  que: string;
}

export function CifrasTecnicas({ cifras, titulo = "Cifras técnicas" }: { cifras: readonly CifraTecnica[]; titulo?: string }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button
        type="button"
        className={buttonClassName({ variant: "outline", size: "sm", className: s.boton })}
        aria-haspopup="dialog"
        onClick={() => setAbierta(true)}
      >
        {titulo}
      </button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} label={titulo}>
        <SheetTitulo>{titulo}</SheetTitulo>
        <ul className={s.tecnicas}>
          {cifras.map((c) => (
            <li key={c.nombre}>
              <b>{c.nombre}</b>
              <span>{c.valor}</span>
              <small>{c.que}</small>
            </li>
          ))}
        </ul>
        <SheetAcciones>
          <button type="button" className={buttonClassName({ variant: "outline" })} onClick={() => setAbierta(false)}>
            Cerrar
          </button>
        </SheetAcciones>
      </Sheet>
    </>
  );
}
