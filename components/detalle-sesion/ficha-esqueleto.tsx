import { BarraDeAccion, CuerpoDeFicha, HuecoDeFicha, LienzoDeFicha, TarjetaDeFicha } from "@/components/detalle/piezas";
import detalle from "@/components/detalle/detalle.module.css";

import s from "./ficha.module.css";

/**
 * LA FICHA MIENTRAS CARGA: su misma forma, hueco a hueco (la vuelta y el «⋯»,
 * el cuadro del icono, el título, la fecha, las tres cifras, el título de la
 * sección, el perfil con sus filas y la barra de abajo). Al llegar los datos
 * es un fundido: nada cambia de sitio.
 */
export function FichaEsqueleto() {
  return (
    <LienzoDeFicha>
      <div className={s.esqNav} aria-hidden>
        <HuecoDeFicha style={{ width: 112, height: 22 }} />
        <HuecoDeFicha style={{ width: 28, height: 22 }} />
      </div>
      <div className={detalle.cabecera} aria-hidden>
        <div className={s.esqTitular}>
          <HuecoDeFicha style={{ width: 56, height: 56, borderRadius: "var(--radius-tarjeta)" }} />
          {/* El alto del título: una línea de `clamp(28px, 8.6vw, 34px)` a 1,18. */}
          <HuecoDeFicha style={{ width: "62%", height: "calc(clamp(28px, 8.6vw, 34px) * 1.18)" }} />
        </div>
        <div className={detalle.linea}>
          <HuecoDeFicha style={{ width: 176, height: 16 }} />
        </div>
      </div>
      <CuerpoDeFicha>
        <TarjetaDeFicha className={detalle.cifras} aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className={detalle.cifra}>
              <HuecoDeFicha style={{ width: 58, height: 12, margin: "2px 0" }} />
              <HuecoDeFicha style={{ width: 70, height: 26, margin: "5px 0 3px" }} />
            </div>
          ))}
        </TarjetaDeFicha>
        <div className={detalle.seccionCabeza} aria-hidden>
          <HuecoDeFicha style={{ width: 132, height: 26.4 }} />
        </div>
        <TarjetaDeFicha aria-hidden>
          <div className={s.perfil}>
            <div className={s.lectura}>
              <HuecoDeFicha style={{ width: 200, height: 14 }} />
            </div>
            <HuecoDeFicha style={{ height: 104, marginTop: 6, marginBottom: 18 }} />
            <HuecoDeFicha style={{ width: "100%", height: 12, margin: "10.5px 0 2px" }} />
          </div>
          <div className={s.esqFilas}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={s.esqFila}>
                <HuecoDeFicha style={{ height: 40, borderRadius: 2 }} />
                <span>
                  <HuecoDeFicha style={{ width: "58%", height: 16 }} />
                  <HuecoDeFicha style={{ width: "40%", height: 13, marginTop: 8 }} />
                </span>
                <HuecoDeFicha style={{ height: 16 }} />
              </div>
            ))}
          </div>
        </TarjetaDeFicha>
        <span className="sr-only" role="status">
          Cargando la sesión…
        </span>
      </CuerpoDeFicha>
      <BarraDeAccion etiqueta="Cargando">
        <HuecoDeFicha style={{ height: "var(--control-alto)", borderRadius: "var(--radio-boton)" }} />
      </BarraDeAccion>
    </LienzoDeFicha>
  );
}
