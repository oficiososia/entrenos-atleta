import { BatteryFull, BatteryLow, BatteryMedium, TrendingUp, Zap } from "lucide-react";
import { useId, type CSSProperties } from "react";

import { conSigno, estadoDeFrescura, fraseDeFrescura, graficaDeForma, type PuntoDeLaPmc } from "./forma";
import s from "./forma.module.css";

/**
 * LA TARJETA DE LA FORMA (compartida, 23-dic-2026; la estrena «Hoy» con la
 * dirección A del mockup, «como Fitness»): arriba la frescura de hoy en
 * grande con el color de su estado (negativa en naranja, como en Analítica);
 * la leyenda «Fondo 62 · Fatiga 79»; la gráfica de 6 semanas con el fondo
 * (CTL, azul de Nexo con relleno) y la fatiga (ATL, naranja), cada una con el
 * punto de hoy; y debajo las tres métricas, cada una con su icono en un
 * cuadrado de 28 px (como Ajustes de iOS) y una frase que dice qué es.
 *
 * Las líneas se dibujan solas (`stroke-dashoffset` sobre `pathLength=1`) y los
 * puntos de hoy aparecen al final; con `prefers-reduced-motion`, ya dibujadas.
 *
 * Colores: solo tokens que ya existen. Fondo = el secundario de la marca
 * (`--marca-secundario-*`), fatiga = el naranja de la Z6 (`--zone-z6*`),
 * frescura = éxito o aviso (`--color-success*` / `--color-warning*`).
 *
 * Sin servidor ni cliente propio: lo pinta quien tenga la serie. No hereda
 * nada de la pantalla que la usa (ni márgenes ni estilos de «Hoy»): es una
 * tarjeta completa que se coloca donde haga falta.
 *
 * API:
 *   · `serie`      puntos diarios de la PMC ({ fecha, ctl, atl, tsb }), en
 *                  orden; se usan los últimos `dias`. Con menos de 2 puntos
 *                  no pinta nada (devuelve null): quien la usa decide qué
 *                  decir sin datos.
 *   · `dias`       cuántos días dibujar (42 = 6 semanas por defecto).
 *   · `titulo`     el rótulo de arriba («Frescura»).
 *   · `subtitulo`  el periodo («Últimas 6 semanas»).
 *   · `className`  para colocarla (márgenes del contenedor), no para cambiarla.
 *
 * Uso: `<TarjetaDeForma serie={pmc.serie} />` (Hoy, el calendario…).
 */
export function TarjetaDeForma({
  serie,
  dias = 42,
  titulo = "Frescura",
  subtitulo = "Últimas 6 semanas",
  className,
}: {
  serie: readonly PuntoDeLaPmc[];
  dias?: number;
  titulo?: string;
  subtitulo?: string;
  className?: string;
}) {
  const id = `forma${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const g = graficaDeForma(serie, { dias });
  if (!g) return null;
  const estado = estadoDeFrescura(g.hoy.tsb);
  // El color sigue la regla de la casa (Analítica y Calendario): por debajo
  // de cero, naranja de aviso; de cero arriba, verde. La batería, el matiz.
  const positiva = g.hoy.tsb >= 0;
  const Bateria = estado === "fresco" ? BatteryFull : estado === "equilibrio" ? BatteryMedium : BatteryLow;

  return (
    <div className={className ? `${s.tarjeta} ${className}` : s.tarjeta} data-frescura={positiva ? "positiva" : "negativa"}>
      <div className={s.cabeza}>
        <p>
          <b>{titulo}</b>
          <small>{subtitulo}</small>
        </p>
        <span className={s.grande}>
          <span className="sr-only">Frescura de hoy: </span>
          {conSigno(g.hoy.tsb)}
        </span>
      </div>

      {/* Qué es cada línea, con su cifra de hoy (como en Analítica). Las cifras
          ya las lee el lector en las métricas de abajo. */}
      <p className={s.leyenda} aria-hidden>
        <span style={{ "--c": "var(--forma-ctl)" } as CSSProperties}>
          <i />
          Fondo <b>{g.hoy.ctl}</b>
        </span>
        <span style={{ "--c": "var(--forma-atl)" } as CSSProperties}>
          <i />
          Fatiga <b>{g.hoy.atl}</b>
        </span>
      </p>

      <div className={s.lienzo}>
      <svg
        className={s.grafica}
        viewBox={`0 0 ${g.ancho} ${g.alto}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Forma de fondo ${g.hoy.ctl} y fatiga ${g.hoy.atl} en las últimas seis semanas`}
      >
        <defs>
          <linearGradient id={`${id}-relleno`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--forma-ctl)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--forma-ctl)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {g.guias.map((y) => (
          <line key={y} x1="0" x2={g.ancho} y1={y} y2={y} className={s.guia} vectorEffect="non-scaling-stroke" />
        ))}
        <path d={g.ctlRelleno} fill={`url(#${id}-relleno)`} className={s.relleno} />
        <path d={g.ctl} pathLength={1} className={`${s.linea} ${s.lineaCtl}`} vectorEffect="non-scaling-stroke" />
        <path d={g.atl} pathLength={1} className={`${s.linea} ${s.lineaAtl}`} vectorEffect="non-scaling-stroke" />
      </svg>
      {/* Los puntos de hoy van fuera del SVG estirado: así son círculos, no óvalos. */}
      <div className={s.puntos} aria-hidden>
        <span className={s.punto} style={{ "--y": `${(g.finAtl.y / g.alto) * 100}%`, "--c": "var(--forma-atl)" } as CSSProperties} />
        <span className={s.punto} style={{ "--y": `${(g.finCtl.y / g.alto) * 100}%`, "--c": "var(--forma-ctl)" } as CSSProperties} />
      </div>
      </div>
      <div className={s.eje} aria-hidden>
        {g.eje.map((e) => (
          <span key={e.texto}>{e.texto}</span>
        ))}
      </div>

      <ul className={s.metricas}>
        <Metrica
          icono={<TrendingUp aria-hidden />}
          fondo="var(--forma-ctl-icono)"
          nombre="Forma de fondo · CTL"
          frase="Lo entrenado en las últimas 6 semanas"
          valor={String(g.hoy.ctl)}
          color="var(--forma-ctl)"
        />
        <Metrica
          icono={<Zap aria-hidden />}
          fondo="var(--forma-atl-icono)"
          nombre="Fatiga · ATL"
          frase="Lo que llevas en los últimos 7 días"
          valor={String(g.hoy.atl)}
          color="var(--forma-atl)"
        />
        <Metrica
          icono={<Bateria aria-hidden />}
          fondo="var(--forma-tsb-icono)"
          nombre="Frescura · TSB"
          frase={fraseDeFrescura(g.hoy.tsb)}
          valor={conSigno(g.hoy.tsb)}
          color="var(--forma-tsb)"
        />
      </ul>
    </div>
  );
}

function Metrica({
  icono,
  fondo,
  nombre,
  frase,
  valor,
  color,
}: {
  icono: React.ReactNode;
  fondo: string;
  nombre: string;
  frase: string;
  valor: string;
  color: string;
}) {
  return (
    <li className={s.metrica}>
      <span className={s.icono} style={{ background: fondo }}>
        {icono}
      </span>
      <span className={s.texto}>
        <b>{nombre}</b>
        <small>{frase}</small>
      </span>
      <span className={s.valor} style={{ color }}>
        {valor}
      </span>
    </li>
  );
}
