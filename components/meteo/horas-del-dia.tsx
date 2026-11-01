import { ArrowUp, Sunrise, Sunset } from "lucide-react";

import type {
  GraficaDelDia,
  HoraDeLaGrafica,
} from "@/lib/meteo/grafica-del-dia";
import { ICONO_DICHO } from "@/lib/meteo/resumen-del-dia";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./vista-del-tiempo.module.css";

/**
 * LAS HORAS DEL DÍA EN EL MÓVIL — una tabla con UNA FILA POR HORA (en el
 * móvil las horas van a lo alto: decisión del 1-nov-2026). Por fila: la hora
 * (y el amanecer o el atardecer si caen en ella), el cielo, la temperatura con
 * su curva corriendo de fila en fila, la lluvia (mm y % SOLO si llueve, con
 * su barra; un día seco no tiene esa columna) y el viento (flecha hacia donde va, media y racha). La raya fina
 * verde a la izquierda es lo seco, como en la tira; la noche, sombreada; la
 * mejor hora, teñida. Hoy empieza en la hora en curso.
 *
 * Desde 768 px la sustituye la gráfica con una columna por hora
 * (`grafica-del-tiempo.tsx`): las dos pintan lo mismo de `graficaDelDia`
 * (`lib/meteo/grafica-del-dia.ts`); aquí no se calcula nada del tiempo, solo
 * dónde va cada cosa. Tabla de verdad, con cabeceras de fila y de columna.
 * Sin hooks.
 */

/** La temperatura → posición horizontal (en %) dentro de su columna, con margen a los lados. */
function xDe(t: number, min: number, max: number) {
  return 10 + ((t - min) / (max - min || 1)) * 80;
}

const mm = (x: number) =>
  x.toLocaleString("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

export function HorasDelDia({
  g,
  titulo,
}: {
  g: GraficaDelDia;
  titulo: string;
}) {
  const visibles = g.horas
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => !h.pasada);
  const { min, max } = g.temperatura;
  const ahora = g.ahora != null ? Math.floor(g.ahora) : null;
  // Un día seco no gasta una columna vacía: la de la lluvia, solo si alguna hora llueve.
  const llueve = visibles.some(({ h }) => h.llueve);
  const luzEn = (i: number) =>
    g.marcasDeLuz.find((m) => m.posicion >= i && m.posicion < i + 1) ?? null;

  return (
    <table className={styles.horas}>
      <caption className="sr-only">Hora a hora, {titulo.toLowerCase()}</caption>
      <colgroup>
        <col className={styles.colHora} />
        <col className={styles.colCielo} />
        <col />
        {llueve && <col className={styles.colLluvia} />}
        <col className={styles.colViento} />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">Hora</th>
          <th scope="col">
            <span className="sr-only">Cielo</span>
          </th>
          <th scope="col">Temperatura</th>
          {llueve && <th scope="col">Lluvia</th>}
          <th scope="col">Viento · racha</th>
        </tr>
      </thead>
      <tbody>
        {visibles.map(({ h, i }, k) => {
          const x = xDe(h.temperaturaC, min, max);
          const antes =
            k > 0 ? xDe(visibles[k - 1].h.temperaturaC, min, max) : null;
          const despues =
            k < visibles.length - 1
              ? xDe(visibles[k + 1].h.temperaturaC, min, max)
              : null;
          const luz = luzEn(i);
          return (
            <tr
              key={h.clave}
              data-noche={h.noche || undefined}
              data-seca={h.seca || undefined}
              data-llueve={h.llueve || undefined}
              data-banda={h.banda ?? undefined}
              data-ahora={i === ahora || undefined}
            >
              <th scope="row" className={styles.horaCelda}>
                <span className={styles.horaNumero}>
                  {i === ahora ? "Ahora" : String(h.horaLocal).padStart(2, "0")}
                </span>
                {i === ahora && (
                  <span className="sr-only">, {h.horaLocal}:00</span>
                )}
                {luz && (
                  <span className={styles.horaLuz}>
                    {luz.tipo === "amanecer" ? (
                      <Sunrise aria-hidden />
                    ) : (
                      <Sunset aria-hidden />
                    )}
                    <span className="sr-only">
                      {luz.tipo === "amanecer"
                        ? "amanece a las"
                        : "anochece a las"}{" "}
                    </span>
                    {luz.hora}
                  </span>
                )}
              </th>
              <td
                className={styles.cieloCelda}
                aria-label={h.icono ? ICONO_DICHO[h.icono] : "sin dato"}
              >
                <IconoDelTiempoVista
                  icono={h.icono}
                  className={styles.cieloIcono}
                />
              </td>
              <td className={styles.tempCelda}>
                <div className={styles.tempCaja}>
                  <span className={styles.tempValor}>
                    {Math.round(h.temperaturaC)}°
                    <span className="sr-only">C</span>
                  </span>
                  <span className={styles.tempCurva} aria-hidden>
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                      <path
                        d={`M${antes != null ? (antes + x) / 2 : x},${antes != null ? 0 : 50} L${x},50 L${despues != null ? (despues + x) / 2 : x},${despues != null ? 100 : 50}`}
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                    <span
                      className={styles.tempPunto}
                      style={{ left: `${x}%` }}
                      data-extremo={
                        h.temperaturaC === max
                          ? "max"
                          : h.temperaturaC === min
                            ? "min"
                            : undefined
                      }
                    />
                  </span>
                </div>
              </td>
              {llueve && (
                <td className={styles.lluviaCelda}>
                  {h.llueve ? (
                    <Lluvia h={h} tope={g.lluviaTopeMm} />
                  ) : (
                    <span className="sr-only">seco</span>
                  )}
                </td>
              )}
              <td
                className={styles.vientoCelda}
                data-fuerte={h.vientoFuerte || undefined}
              >
                <span className={styles.vientoCaja}>
                  <ArrowUp
                    className={styles.vientoFlecha}
                    style={{ transform: `rotate(${h.flechaGrados}deg)` }}
                    aria-hidden
                  />
                  <span className="sr-only">del {h.cardinal}, </span>
                  <span className={styles.vientoMedia}>
                    {Math.round(h.vientoKmh)}
                  </span>
                  {h.rachaKmh != null && (
                    <span className={styles.vientoRacha}>
                      <span className="sr-only"> km/h, rachas de </span>
                      {Math.round(h.rachaKmh)}
                    </span>
                  )}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Lluvia({ h, tope }: { h: HoraDeLaGrafica; tope: number }) {
  const cae = (h.lluviaMm ?? 0) > 0;
  return (
    <span className={styles.lluviaCaja}>
      {cae && (
        <span
          className={styles.lluviaBarra}
          style={{
            width: `${Math.min(100, ((h.lluviaMm ?? 0) / tope) * 100)}%`,
          }}
          aria-hidden
        />
      )}
      {cae && <span className={styles.lluviaMm}>{mm(h.lluviaMm!)} mm</span>}
      {h.probLluviaPct != null && (
        <span className={styles.lluviaPct}>
          {Math.round(h.probLluviaPct)} %
        </span>
      )}
    </span>
  );
}
