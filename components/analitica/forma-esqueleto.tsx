"use client";

/**
 * EL ESQUELETO DE «TU FORMA»: la misma caja que la tarjeta de verdad. Usa sus
 * clases y sus textos (ocultos tras un hueso gris), así que mide lo mismo a
 * cualquier ancho y al llegar los datos no se mueve nada. El selector es el de
 * verdad, quieto: no cambia al cargar.
 */
import f from "@/components/forma/forma.module.css";
import fi from "@/components/forma/forma-interactiva.module.css";
import { RANGOS } from "@/components/forma/forma-interactiva";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import s from "./analitica.module.css";

const FILAS = [
  ["Forma de fondo · CTL", "Lo entrenado en las últimas 6 semanas", "52"],
  ["Fatiga · ATL", "Lo que llevas en los últimos 7 días", "64"],
  ["Frescura · TSB", "Fondo menos fatiga: hoy vas en equilibrio", "−12"],
] as const;

export function FormaEsqueleto() {
  return (
    <div>
      <p className="sr-only" role="status">
        Cargando tu forma…
      </p>
      <div aria-hidden inert>
        <SelectorSegmentado
          opciones={RANGOS}
          valor="6s"
          onCambio={() => {}}
          etiqueta="Periodo de la forma"
          idPanel="forma-esqueleto"
          className={fi.rango}
        />
        <div className={f.tarjeta}>
          <div className={f.cabeza}>
            <p>
              <b>
                <span className={s.huesoTexto}>Frescura</span>
              </b>
              <small>
                <span className={s.huesoTexto}>Hoy, con mucha carga</span>
              </small>
            </p>
            <span className={f.cifra}>
              <span className={f.grande} style={{ color: "transparent" }}>
                <span className={s.huesoTexto}>−12</span>
              </span>
              <small>
                <span className={s.huesoTexto}>hoy</span>
              </small>
            </span>
          </div>
          <p className={f.leyenda}>
            <span className={s.huesoTexto}>Fondo 52</span>
            <span className={s.huesoTexto}>Fatiga 64</span>
          </p>
          <div className={f.lienzo}>
            <svg className={f.grafica} viewBox="0 0 320 120" preserveAspectRatio="none">
              <path d="M0 84 C 60 78, 110 70, 170 60 S 270 46, 320 40" className={s.lineaHueso} vectorEffect="non-scaling-stroke" />
              <path d="M0 96 C 50 70, 100 92, 160 64 S 260 30, 320 52" className={s.lineaHueso} vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <div className={fi.eje} />
          <ul className={f.metricas}>
            {FILAS.map(([nombre, frase, valor]) => (
              <li key={nombre} className={f.metrica}>
                <span className={`${f.icono} ${s.hueso}`} />
                <span className={f.texto}>
                  <b>
                    <span className={s.huesoTexto}>{nombre}</span>
                  </b>
                  <small>
                    <span className={s.huesoTexto}>{frase}</span>
                  </small>
                </span>
                <span className={f.valor}>
                  <span className={s.huesoTexto}>{valor}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
