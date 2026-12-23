/**
 * LOS ESQUELETOS DE LAS PANTALLAS DE DETALLE: la misma pila de tarjetas que la
 * pantalla que llega (cifra grande, gráfica, lista), con sus altos.
 */
import { Cargando, CifraEsqueleto, GraficaEsqueleto, ListaEsqueleto } from "./esqueletos";
import s from "./analitica.module.css";

const rotulo = (
  <h2 className={s.rotuloDeGrupo} aria-hidden>
    <span className={s.huesoTexto}>Un grupo de la lista</span>
  </h2>
);

export function VolumenEsqueleto() {
  return (
    <div className={s.detalle}>
      <Cargando que="tu volumen" />
      <CifraEsqueleto />
      <GraficaEsqueleto alto={150} lectura />
      {rotulo}
      <ListaEsqueleto filas={3} icono />
    </div>
  );
}

export function ZonasEsqueleto() {
  return (
    <div className={s.detalle}>
      <Cargando que="tus zonas" />
      <span className={s.hueso} style={{ height: "var(--segmentado-alto, 36px)" }} aria-hidden />
      <CifraEsqueleto />
      <ListaEsqueleto filas={5} />
    </div>
  );
}

export function MarcasEsqueleto() {
  return (
    <div className={s.detalle}>
      <Cargando que="tus marcas" />
      <CifraEsqueleto />
      {rotulo}
      <ListaEsqueleto filas={4} />
    </div>
  );
}

/** Potencia y Carrera: la cifra con su frase y la curva con su tira de cifras. */
export function CurvaEsqueleto() {
  return (
    <div className={s.detalle}>
      <Cargando que="tus curvas" />
      <CifraEsqueleto />
      <GraficaEsqueleto alto={160} tira={5} />
    </div>
  );
}
