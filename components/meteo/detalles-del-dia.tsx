import { Sun, Thermometer, Umbrella, Wind } from "lucide-react";

import type { DiaDeLaVista } from "@/lib/meteo/vista-del-dia";
import { cn } from "@/lib/utils";

import { TARJETA } from "./cielo";
import styles from "./vista-del-tiempo.module.css";

/**
 * LAS FICHAS DE DETALLE del día (encargo 6, 2-nov-2026), en rejilla de dos
 * como en las apps del tiempo: VIENTO (la brújula con hacia dónde va, la
 * media, de dónde viene y las rachas; hoy el de ahora, otro día el de la hora
 * útil más ventosa), LLUVIA (los mm de las horas útiles y la línea de lo seco),
 * SOL (el arco del día con el sol donde va, amanecer y atardecer) y CALOR solo
 * si lo hay (cuándo aprieta, en palabras: nada de WBGT). Todo llega hecho de
 * `vistaDelDia` (`lib/meteo/vista-del-dia.ts`). Lo gráfico, `role="img"` con su
 * descripción. Sin hooks.
 */
const mm = (x: number) => x.toLocaleString("es-ES", { maximumFractionDigits: 1 });

export function DetallesDelDia({ dia, esHoy }: { dia: DiaDeLaVista; esHoy: boolean }) {
  const v = dia.viento;
  return (
    <div className={styles.detalles}>
      {v && (
        <section className={cn(TARJETA, styles.detalle)} aria-labelledby="detalle-viento">
          <h2 id="detalle-viento" className={cn("rotulo", styles.detalleTitulo)}>
            <Wind className={styles.detalleIcono} aria-hidden />
            {v.deAhora ? "Viento" : "Viento máx."}
          </h2>
          <div className={styles.detalleViento}>
            <p className={styles.detalleGrande}>
              {Math.round(v.kmh)}
              <span className={styles.detalleUnidad}> km/h</span>
            </p>
            <svg
              viewBox="0 0 64 64"
              className={styles.brujula}
              role="img"
              aria-label={`Viento del ${v.cardinal}, ${Math.round(v.kmh)} km/h${v.rachaKmh != null ? `, rachas de ${Math.round(v.rachaKmh)}` : ""}`}
            >
              <circle cx="32" cy="32" r="29" className={styles.brujulaAro} />
              {["N", "E", "S", "O"].map((p, i) => (
                <text
                  key={p}
                  x={32 + Math.sin((i * Math.PI) / 2) * 23}
                  y={32 - Math.cos((i * Math.PI) / 2) * 23 + 3.5}
                  className={styles.brujulaLetra}
                >
                  {p}
                </text>
              ))}
              {/* La flecha apunta hacia donde VA el viento (de donde viene + 180). */}
              <g transform={`rotate(${(v.dirGrados + 180) % 360} 32 32)`}>
                <line x1="32" y1="44" x2="32" y2="24" className={styles.brujulaFlecha} />
                <path d="M32 17l5.5 8h-11z" className={styles.brujulaPunta} />
              </g>
            </svg>
          </div>
          <p className={styles.detalleLinea}>Del {v.cardinal}</p>
          {v.rachaKmh != null && <p className={styles.detalleLinea}>Rachas de {Math.round(v.rachaKmh)} km/h</p>}
        </section>
      )}

      <section className={cn(TARJETA, styles.detalle)} aria-labelledby="detalle-lluvia">
        <h2 id="detalle-lluvia" className={cn("rotulo", styles.detalleTitulo)}>
          <Umbrella className={styles.detalleIcono} aria-hidden />
          Lluvia
        </h2>
        <p className={styles.detalleGrande}>
          {mm(dia.lluviaMm)}
          <span className={styles.detalleUnidad}> mm</span>
          <span className="sr-only"> {esHoy ? "en lo que queda de día" : "en el día"}</span>
        </p>
        <p className={styles.detalleLinea}>{dia.lectura}</p>
      </section>

      {dia.luz && (
        <section className={cn(TARJETA, styles.detalle)} aria-labelledby="detalle-sol">
          <h2 id="detalle-sol" className={cn("rotulo", styles.detalleTitulo)}>
            <Sun className={styles.detalleIcono} aria-hidden />
            Sol
          </h2>
          <ArcoDelSol sol={dia.luz.sol} amanecer={dia.luz.amanecer} atardecer={dia.luz.atardecer} />
          <p className={styles.detalleFila}>
            <span>Amanece {dia.luz.amanecer}</span>
            <span>Anochece {dia.luz.atardecer}</span>
          </p>
        </section>
      )}

      {dia.calor && (
        <section className={cn(TARJETA, styles.detalle)} data-calor aria-labelledby="detalle-calor">
          <h2 id="detalle-calor" className={cn("rotulo", styles.detalleTitulo)}>
            <Thermometer className={styles.detalleIcono} aria-hidden />
            Sensación
          </h2>
          <p className={styles.detalleMedio}>{dia.calor.texto}</p>
          <p className={styles.detalleLinea}>Irás algo más lento a esas horas</p>
        </section>
      )}
    </div>
  );
}

/** El arco del día: del amanecer al atardecer, con el sol donde va (hoy y de día). */
function ArcoDelSol({ sol, amanecer, atardecer }: { sol: number | null; amanecer: string; atardecer: string }) {
  // Media elipse de (8,44) a (112,44) con la cima en y=8.
  const x = sol != null ? 8 + sol * 104 : null;
  const y = sol != null ? 44 - Math.sin(sol * Math.PI) * 36 : null;
  return (
    <svg
      viewBox="0 0 120 52"
      className={styles.arco}
      role="img"
      aria-label={`Amanece a las ${amanecer} y anochece a las ${atardecer}${sol != null ? `; el sol lleva ${Math.round(sol * 100)} % del día` : ""}`}
    >
      <line x1="2" y1="44" x2="118" y2="44" className={styles.arcoHorizonte} />
      <path d="M8 44 A52 36 0 0 1 112 44" className={styles.arcoCamino} />
      {x != null && y != null && (
        <>
          <path d={`M8 44 A52 36 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} className={styles.arcoHecho} />
          <circle cx={x} cy={y} r="5" className={styles.arcoSol} />
        </>
      )}
    </svg>
  );
}
