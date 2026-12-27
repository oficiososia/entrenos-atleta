import { BatteryFull, BatteryLow, BatteryMedium, TrendingUp, Zap } from "lucide-react";
import { useId, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";

import { EntradaDeTrazos } from "./entrada-de-trazos";
import { conSigno, estadoDeFrescura, fechaCorta, fraseDeFrescura, graficaDeForma, type GraficaDeForma, type PuntoDeLaPmc } from "./forma";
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
 * Líneas, relleno y puntos están dibujados por defecto. Al montarla en el
 * navegador, `EntradaDeTrazos` destapa las líneas de izquierda a derecha y
 * hace aparecer los puntos al final; si esa entrada no corre (movimiento
 * reducido, un navegador que no pinta, sin JavaScript), la gráfica está entera.
 *
 * Colores: los de la forma del kit (`--pmc-*`, validados con `dataviz` en
 * claro y en oscuro). Fondo = `--pmc-ctl`, fatiga = `--pmc-atl`, frescura =
 * `--pmc-tsb-pos` o `--pmc-tsb-neg`. Los mismos en Hoy, Calendario y Analítica.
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
 *   · `sinDatosDesde` el último día con datos, si después puede faltar algo
 *                  (`lib/athlete/datos-de-la-forma.ts`). La serie tiene que
 *                  acabar en él. La tarjeta lo dice y no habla de hoy: la
 *                  frescura va en neutro, sin el verde o el naranja, y sin
 *                  frase de cómo se llega.
 *   · `className`  para colocarla (márgenes del contenedor), no para cambiarla.
 *
 * Lo que añade la gráfica CON RANGO de Analítica (`forma-interactiva.tsx`,
 * 23-dic-2026). Todo opcional: sin ello, la tarjeta es la de siempre.
 *   · `grafica`    la gráfica ya calculada (otro rango, un tope de puntos),
 *                  para quien necesita sus puntos; manda sobre `serie`/`dias`.
 *   · `lectura`    las cifras de OTRO día (el que hay bajo el dedo): la
 *                  frescura grande, la leyenda y las tres filas pasan a ser
 *                  las suyas, con su color.
 *   · `pie`        una línea bajo la cifra grande («hoy», «12 dic»).
 *   · `lienzo`     atributos del lienzo (el deslizador: eventos, rol, foco).
 *                  Con `role`, el SVG deja de anunciarse: lo lee el lienzo.
 *   · `capa`       lo que va ENCIMA de la gráfica (el cursor del día).
 *   · `eje`        otro eje en lugar de las cuatro fechas (los meses, en su sitio).
 *
 * Uso: `<TarjetaDeForma serie={pmc.serie} />` (Hoy, el Calendario…). Su
 * esqueleto, con la forma exacta, es `<TarjetaDeFormaEsqueleto />`.
 */
export function TarjetaDeForma({
  serie,
  dias = 42,
  titulo = "Frescura",
  sinDatosDesde,
  subtitulo = sinDatosDesde ? `Datos hasta el ${fechaCorta(sinDatosDesde)}` : "Últimas 6 semanas",
  hasta = sinDatosDesde,
  className,
  grafica,
  lectura,
  pie,
  lienzo,
  capa,
  eje,
}: {
  serie: readonly PuntoDeLaPmc[];
  dias?: number;
  titulo?: string;
  subtitulo?: string;
  /** La serie acaba en un día pasado (`AAAA-MM-DD`): el eje y la frase lo dicen. Sin él, hoy. */
  hasta?: string;
  /** El último día con datos, si después puede faltar algo: no se habla de hoy. */
  sinDatosDesde?: string;
  className?: string;
  grafica?: GraficaDeForma | null;
  lectura?: { ctl: number; atl: number; tsb: number } | null;
  pie?: string;
  lienzo?: HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };
  capa?: ReactNode;
  eje?: ReactNode;
}) {
  const id = `forma${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const g = grafica ?? graficaDeForma(serie, { dias, hasta });
  if (!g) return null;
  // Las cifras que se leen: las de hoy o, recorriendo la gráfica, las del día elegido.
  const dia = lectura ?? g.hoy;
  const estado = estadoDeFrescura(dia.tsb);
  // El color sigue la regla de la casa (Analítica y Calendario): por debajo
  // de cero, naranja de aviso; de cero arriba, verde. La batería, el matiz.
  const positiva = dia.tsb >= 0;
  // La cifra del último día con datos no dice cómo está hoy: sin color de estado.
  const neutra = sinDatosDesde != null && !lectura;
  const Bateria = estado === "fresco" ? BatteryFull : estado === "equilibrio" ? BatteryMedium : BatteryLow;

  return (
    <div className={className ? `${s.tarjeta} ${className}` : s.tarjeta} data-frescura={neutra ? "neutra" : positiva ? "positiva" : "negativa"}>
      <div className={s.cabeza}>
        <p>
          <b>{titulo}</b>
          <small>{subtitulo}</small>
        </p>
        {pie ? (
          <span className={s.cifra}>
            <span className={s.grande}>
              <span className="sr-only">{lectura ? "Frescura: " : hasta ? "Frescura de ese día: " : "Frescura de hoy: "}</span>
              {conSigno(dia.tsb)}
            </span>
            <small>{pie}</small>
          </span>
        ) : (
          <span className={s.grande}>
            <span className="sr-only">{hasta ? "Frescura de ese día: " : "Frescura de hoy: "}</span>
            {conSigno(dia.tsb)}
          </span>
        )}
      </div>

      {/* Qué es cada línea, con su cifra de hoy (como en Analítica). Las cifras
          ya las lee el lector en las métricas de abajo. */}
      <p className={s.leyenda} aria-hidden>
        <span style={{ "--c": "var(--forma-ctl)" } as CSSProperties}>
          <i />
          Fondo <b>{dia.ctl}</b>
        </span>
        <span style={{ "--c": "var(--forma-atl)" } as CSSProperties}>
          <i />
          Fatiga <b>{dia.atl}</b>
        </span>
      </p>

      <div {...lienzo} className={lienzo?.className ? `${s.lienzo} ${lienzo.className}` : s.lienzo}>
      <svg
        className={s.grafica}
        viewBox={`0 0 ${g.ancho} ${g.alto}`}
        preserveAspectRatio="none"
        {...(lienzo?.role
          ? { "aria-hidden": true }
          : { role: "img", "aria-label": `Forma de fondo ${g.hoy.ctl} y fatiga ${g.hoy.atl} en ${hasta ? `las seis semanas hasta el ${fechaCorta(hasta)}` : "las últimas seis semanas"}` })}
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
        <EntradaDeTrazos>
          <path d={g.ctlRelleno} fill={`url(#${id}-relleno)`} data-trazo="area" data-entrada="relleno" />
          <path d={g.ctl} className={`${s.linea} ${s.lineaCtl}`} vectorEffect="non-scaling-stroke" data-trazo="linea" data-entrada="linea" />
          <path d={g.atl} className={`${s.linea} ${s.lineaAtl}`} vectorEffect="non-scaling-stroke" data-trazo="linea" data-entrada="linea" />
        </EntradaDeTrazos>
      </svg>
      {/* Los puntos de hoy van fuera del SVG estirado: así son círculos, no óvalos. */}
      <EntradaDeTrazos como="div" className={s.puntos} aria-hidden>
        <span className={s.punto} data-trazo="punto" data-entrada="punto" style={{ "--y": `${(g.finAtl.y / g.alto) * 100}%`, "--c": "var(--forma-atl)" } as CSSProperties} />
        <span className={s.punto} data-trazo="punto" data-entrada="punto" style={{ "--y": `${(g.finCtl.y / g.alto) * 100}%`, "--c": "var(--forma-ctl)" } as CSSProperties} />
      </EntradaDeTrazos>
      {capa}
      </div>
      {eje ?? (
        <div className={s.eje} aria-hidden>
          {g.eje.map((e) => (
            <span key={e.texto}>{e.texto}</span>
          ))}
        </div>
      )}

      <ul className={s.metricas}>
        <Metrica
          icono={<TrendingUp aria-hidden />}
          fondo="var(--forma-ctl-icono)"
          nombre="Forma de fondo · CTL"
          frase={sinDatosDesde ? "Lo entrenado en las 6 semanas anteriores" : "Lo entrenado en las últimas 6 semanas"}
          valor={String(dia.ctl)}
          color="var(--forma-ctl)"
        />
        <Metrica
          icono={<Zap aria-hidden />}
          fondo="var(--forma-atl-icono)"
          nombre="Fatiga · ATL"
          frase={sinDatosDesde ? "Lo de los 7 días anteriores" : "Lo que llevas en los últimos 7 días"}
          valor={String(dia.atl)}
          color="var(--forma-atl)"
        />
        <Metrica
          icono={<Bateria aria-hidden />}
          fondo="var(--forma-tsb-icono)"
          nombre="Frescura · TSB"
          frase={
            sinDatosDesde
              ? lectura
                ? "Fondo menos fatiga"
                : `La del ${fechaCorta(sinDatosDesde)}: la de después no se sabe`
              : fraseDeFrescura(g.hoy.tsb, { pasado: hasta != null })
          }
          valor={conSigno(dia.tsb)}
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

/** Sin una sola carga todavía no hay forma: se dice qué saldrá aquí y cuándo. */
export function FormaVacia({ className }: { className?: string }) {
  return (
    <div className={className ? `${s.tarjeta} ${s.vacia} ${className}` : `${s.tarjeta} ${s.vacia}`}>
      <b>Aún no hay forma que enseñar</b>
      <p>Con tus primeros entrenos registrados verás aquí tu fondo, tu fatiga y tu frescura.</p>
    </div>
  );
}

/** Un hueso del esqueleto: bloque gris con el brillo de la casa (`.esqueleto`). */
function Hueso({ w, h, r, style }: { w?: number | string; h: number; r?: number; style?: CSSProperties }) {
  return (
    <span
      className={`esqueleto ${s.hueso}`}
      style={{ width: typeof w === "number" ? `${w}px` : (w ?? "100%"), height: `${h}px`, ...(r != null ? { borderRadius: `${r}px` } : {}), ...style }}
    />
  );
}

/**
 * La tarjeta mientras llega la serie, con su forma EXACTA (medida contra la de
 * verdad: CLS 0): cabecera con la cifra, la leyenda, la gráfica de 120 y las
 * tres métricas. Para el `fallback` de un `<Suspense>` o `<Revelado>`.
 */
export function TarjetaDeFormaEsqueleto({ className }: { className?: string }) {
  return (
    <div className={className ? `${s.tarjeta} ${className}` : s.tarjeta} aria-hidden>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div style={{ display: "grid", gap: 6 }}>
          <Hueso w={80} h={15} />
          <Hueso w={120} h={13} />
        </div>
        <Hueso w={52} h={30} />
      </div>
      {/* La leyenda «Fondo · Fatiga»: 18 de alto y 10 de aire. */}
      <div style={{ height: 18, marginTop: 10, display: "flex", alignItems: "center" }}>
        <Hueso w={150} h={13} />
      </div>
      <Hueso h={120} r={8} style={{ marginTop: 8 }} />
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", padding: "10px 0", gap: 12 }}>
          <Hueso w={28} h={28} r={8} />
          <div style={{ flex: 1, display: "grid", gap: 6 }}>
            <Hueso w="48%" h={15} />
            <Hueso w="72%" h={13} />
          </div>
          <Hueso w={36} h={24} />
        </div>
      ))}
    </div>
  );
}
