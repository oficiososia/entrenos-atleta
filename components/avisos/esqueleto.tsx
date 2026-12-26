import { MarcoDeAvisos } from "./marco";
import s from "./avisos.module.css";

/**
 * El esqueleto de «Avisos»: la barra y el título de verdad, y debajo la forma
 * exacta de lo que llega (un rótulo de día y sus filas: el cuadro del icono y
 * tres líneas). Al llegar los avisos, el título no se mueve.
 */

function Hueso({ ancho, alto, className }: { ancho: number | string; alto: number; className?: string }) {
  return <span className={`${s.hueso} ${className ?? ""}`} style={{ width: ancho, height: alto }} />;
}

function Filas({ n }: { n: number }) {
  return (
    <div className={s.lista}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={s.fila}>
          <Hueso ancho={29} alto={29} className={s.icono} />
          <span className={s.lineas}>
            <Hueso ancho="62%" alto={14} />
            <Hueso ancho="92%" alto={12} />
            <Hueso ancho="40%" alto={11} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function AvisosEsqueleto() {
  return (
    <MarcoDeAvisos subtitulo={<Hueso ancho={90} alto={12} className="mt-1" />}>
      <div aria-hidden>
        <div className={s.rotulo}>
          <Hueso ancho={60} alto={11} className="my-[3.5px]" />
        </div>
        <Filas n={3} />
        <div className={s.rotulo}>
          <Hueso ancho={96} alto={11} className="my-[3.5px]" />
        </div>
        <Filas n={2} />
      </div>
      <p className="sr-only" role="status">
        Cargando tus avisos…
      </p>
    </MarcoDeAvisos>
  );
}
