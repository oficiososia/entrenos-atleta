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

/**
 * Potencia y Carrera: la cifra con su frase y la curva con su tira de cifras
 * y su pie. Los textos tapados miden lo que los que llegan (misma frase, con
 * ceros por cifras), así que parten en las mismas líneas a cualquier ancho.
 */
export function CurvaEsqueleto({ de }: { de: "potencia" | "carrera" }) {
  return (
    <div className={s.detalle}>
      <Cargando que="tus curvas" />
      {de === "potencia" ? (
        <CifraEsqueleto frase="Lo que puedes sostener unos 40-60 min." boton />
      ) : (
        <CifraEsqueleto frase="Tu mejor 5 km de los últimos 90 días: 00:00, el 00 nov 2026." />
      )}
      <GraficaEsqueleto
        alto={160}
        tira={5}
        pie={
          de === "potencia"
            ? "Vatios máximos sostenidos en cada duración. 00 salidas con potencia en los últimos 90 días."
            : "Tu mejor ritmo en cada distancia; arriba, lo más rápido. 00 carreras con ritmo en los últimos 90 días."
        }
      />
    </div>
  );
}
