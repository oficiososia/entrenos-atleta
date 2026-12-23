"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Ellipsis } from "lucide-react";

import { useSesionDeLaTarjeta } from "@/components/agenda/estado-de-la-sesion";
import { claseDelBotonRedondo } from "@/components/detalle/piezas";
import { useCelebracion } from "@/components/hoy/celebracion";
import { buttonClassName } from "@/components/ui/button-clases";
import { Icon } from "@/components/ui/icon";
import { Sheet, SheetTitulo } from "@/components/ui/sheet";

import s from "./ficha.module.css";

/**
 * LAS ACCIONES DE LA FICHA (23-dic-2026, dirección A · Ficha).
 *
 * `AccionesDeLaFicha` es el «⋯» de la barra de arriba y su hoja: una lista de
 * filas con icono, título y una línea que dice qué pasa. Las acciones NO se
 * vuelven a escribir aquí: cada una es el control de siempre (la descarga para
 * el reloj, la subida del .FIT, «Dónde hacerlo», saltar, reabrir…), con su
 * propia hoja y su propio guardado. Van montados en `children`, sin pintar,
 * cada uno en un `<div data-accion="clave">`; la fila cierra esta hoja y pulsa
 * el suyo (como `components/agenda/deslizar-la-sesion`).
 *
 * `MarcarHechaDeLaFicha` es «Marcar como hecha»: el formulario de
 * `SesionConEstado` (optimista, con «Deshacer» y la pregunta del dolor), con
 * el rótulo de la ficha.
 */

export interface FilaDeAccion {
  /** La del `data-accion` del control que pulsa; o, con `href`, solo su clave. */
  clave: string;
  titulo: string;
  detalle?: string;
  icono: ReactNode;
  /** En rojo: «Saltar esta sesión». */
  peligro?: boolean;
  /** Una fila que lleva a otra pantalla en vez de pulsar un control. */
  href?: string;
}

/** Lo que tarda la hoja en irse: el control de debajo abre la suya después. */
const SALIDA_MS = 260;

export function AccionesDeLaFicha({
  titulo,
  filas,
  children,
}: {
  /** De qué sesión son, para el lector de pantalla y el título de la hoja. */
  titulo: string;
  filas: readonly FilaDeAccion[];
  children?: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const ocultos = useRef<HTMLDivElement>(null);

  function pulsar(clave: string) {
    setAbierta(false);
    window.setTimeout(() => {
      ocultos.current?.querySelector<HTMLElement>(`[data-accion="${clave}"] button`)?.click();
    }, SALIDA_MS);
  }

  return (
    <>
      {filas.length > 0 ? (
        <button
          type="button"
          className={claseDelBotonRedondo}
          aria-haspopup="dialog"
          aria-label={`Más acciones de «${titulo}»`}
          onClick={() => setAbierta(true)}
        >
          <Ellipsis aria-hidden />
        </button>
      ) : null}
      <Sheet open={abierta} onClose={() => setAbierta(false)} label={`Acciones de «${titulo}»`}>
        <SheetTitulo>{titulo}</SheetTitulo>
        <ul className={s.acciones}>
          {filas.map((f) => {
            const dentro = (
              <>
                {f.icono}
                <span>
                  <b>{f.titulo}</b>
                  {f.detalle ? <span>{f.detalle}</span> : null}
                </span>
              </>
            );
            return (
              <li key={f.clave}>
                {f.href ? (
                  <Link href={f.href} className={s.accion} onClick={() => setAbierta(false)}>
                    {dentro}
                  </Link>
                ) : (
                  <button type="button" className={s.accion} data-peligro={f.peligro || undefined} onClick={() => pulsar(f.clave)}>
                    {dentro}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className={buttonClassName({ variant: "outline", size: "grande", className: s.cancelar })}
          onClick={() => setAbierta(false)}
        >
          Cancelar
        </button>
      </Sheet>
      <div ref={ocultos} className={s.ocultos}>
        {children}
      </div>
    </>
  );
}

function BotonDeHecha({ hecha, enVuelo, titulo }: { hecha: boolean; enVuelo: boolean; titulo?: string }) {
  const { pending } = useFormStatus();
  const ocupado = pending || enVuelo;
  return (
    <button
      type="submit"
      disabled={ocupado && !hecha}
      aria-busy={ocupado || undefined}
      aria-disabled={hecha || undefined}
      onClick={(e) => {
        if (hecha) e.preventDefault();
      }}
      className={buttonClassName({ variant: "oro", size: "grande", className: "pulsable" })}
    >
      <Icon name="hecho" className="size-5" aria-hidden strokeWidth={2.25} />
      {hecha ? "Hecha" : "Marcar como hecha"}
      {titulo ? <span className="sr-only">: {titulo}</span> : null}
    </button>
  );
}

/** «Marcar como hecha». Dentro de `<SesionConEstado>`. Ya hecha y asentada, no pinta nada. */
export function MarcarHechaDeLaFicha({ nombre = null }: { nombre?: string | null }) {
  const sesion = useSesionDeLaTarjeta();
  const fiesta = useCelebracion(sesion.recien, nombre, sesion.conBoton);
  if (!sesion.conBoton) return fiesta ? <div className="relative">{fiesta}</div> : null;
  return (
    <div className="relative">
      <form action={sesion.marcarHecho}>
        <input type="hidden" name="id" value={sesion.id} />
        <input type="hidden" name="status" value="completed" />
        <BotonDeHecha hecha={sesion.estado === "completed"} enVuelo={sesion.enVuelo} titulo={sesion.titulo} />
      </form>
      {fiesta}
    </div>
  );
}
