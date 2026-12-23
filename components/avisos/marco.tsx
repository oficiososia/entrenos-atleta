"use client";

/**
 * marco.tsx — EL ARMAZÓN de «Avisos»: la barra (volver a «Hoy», y a la derecha
 * lo que toque) y el título grande compartido. Lo pintan igual la pantalla
 * con datos, su esqueleto y su fallo: al llegar el contenido, nada de esto se
 * mueve.
 *
 * La campana solo está en «Hoy»: por eso la vuelta dice «Hoy» y va allí.
 */

import { useState, type ReactNode } from "react";
import Link from "next/link";

import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import { VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";

import s from "./avisos.module.css";

export function MarcoDeAvisos({
  subtitulo,
  derecha = null,
  children,
}: {
  /** Bajo el título: «3 sin leer», «Todo leído»… o su hueso. */
  subtitulo: ReactNode;
  /** A la derecha de la barra: «Leer todo». */
  derecha?: ReactNode;
  children: ReactNode;
}) {
  // El título grande sube bajo la barra: entonces la barra dice «Avisos».
  const [plegada, setPlegada] = useState(false);
  return (
    <>
      <nav className={s.barra} aria-label="Avisos" data-plegada={plegada || undefined}>
        <Link href="/" transitionTypes={VOLVER} className={`pulsable ${s.volver}`}>
          <Icon name="atras" />
          Hoy
        </Link>
        <p className={s.barraTitulo} aria-hidden>
          Avisos
        </p>
        {derecha}
      </nav>
      <CabeceraGrande titulo="Avisos" subtitulo={subtitulo} conBarra={false} alPlegarse={setPlegada} />
      <div className={s.cuerpo}>{children}</div>
    </>
  );
}
