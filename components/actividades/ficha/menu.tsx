"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Ellipsis, ExternalLink } from "lucide-react";

import { claseDelBotonRedondo } from "@/components/detalle/piezas";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { Sheet, SheetTitulo } from "@/components/ui/sheet";

import s from "./ficha.module.css";

export interface OpcionDelMenu {
  etiqueta: string;
  href: string;
  /** Sale de la app (intervals.icu): se abre en otra pestaña. */
  externo?: boolean;
}

/**
 * Los «…» de la barra: lo que se puede hacer con la actividad además de
 * leerla (crear un segmento, verla en intervals.icu) y de dónde vino. Sin
 * opciones ni origen, no hay botón.
 */
export function MenuDeLaFicha({ opciones, origen, titulo = "Esta actividad" }: { opciones: OpcionDelMenu[]; origen: string | null; titulo?: string }) {
  const [abierto, setAbierto] = useState(false);
  if (opciones.length === 0 && !origen) return null;
  return (
    <>
      <button type="button" className={claseDelBotonRedondo} aria-label="Más opciones" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        <Ellipsis aria-hidden />
      </button>
      <Sheet open={abierto} onClose={() => setAbierto(false)} label={`Opciones: ${titulo.toLowerCase()}`}>
        <SheetTitulo>{titulo}</SheetTitulo>
        {origen ? <p className={s.origenDelMenu}>Llegó por {origen}.</p> : null}
        {opciones.length > 0 ? (
          <ul className={s.menu}>
            {opciones.map((o) => (
              <li key={o.href}>
                {o.externo ? (
                  <a href={o.href} target="_blank" rel="noopener noreferrer" className={s.opcionDelMenu}>
                    {o.etiqueta}
                    <ExternalLink className="size-4" aria-hidden />
                    <span className="sr-only">(se abre en otra pestaña)</span>
                  </a>
                ) : (
                  <Link href={o.href} transitionTypes={IR_AL_DETALLE} className={s.opcionDelMenu} onClick={() => setAbierto(false)}>
                    {o.etiqueta}
                    <ChevronRight className="size-4" aria-hidden />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </Sheet>
    </>
  );
}
