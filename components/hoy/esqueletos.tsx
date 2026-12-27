import { ArrowUp } from "lucide-react";
import type { CSSProperties } from "react";

import { Page } from "@/components/layout/layouts";
import { TarjetaDeFormaEsqueleto } from "@/components/forma/tarjeta-de-forma";
import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import { TuSemanaEsqueleto } from "@/components/semana/tu-semana";
import { cn } from "@/lib/utils";

import s from "./pantalla.module.css";

/**
 * LOS ESQUELETOS DE «HOY» (dirección A): cada uno con la forma EXACTA de su
 * bloque, para que al llegar el dato (`<Revelado>`, fundido cruzado) nada
 * salte: el tiempo con sus ocho horas, la sesión con su cuadrado de deporte,
 * su título, tres cifras y la silueta de las barras, la semana con sus siete
 * días, y la forma con su gráfica
 * y sus tres filas. El brillo se apaga con `prefers-reduced-motion`.
 *
 * Decorativos: `aria-hidden`, y el `aria-busy` lo pone quien los monta.
 */

function Esq({
  w,
  h,
  r,
  className,
  style,
}: {
  w?: number | string;
  h: number;
  r?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={cn(s.esq, className)}
      style={{
        width: typeof w === "number" ? `${w}px` : (w ?? "100%"),
        height: `${h}px`,
        ...(r != null ? { borderRadius: `${r}px` } : {}),
        ...style,
      }}
    />
  );
}

/** `soloHueco`: no se ve, solo reserva su sitio (`TiempoSinConexion`). */
export function EsqueletoDelTiempo({ soloHueco = false }: { soloHueco?: boolean }) {
  return (
    <div className={cn(s.cielo, soloHueco && s.soloHueco)} aria-hidden data-esqueleto-tiempo={soloHueco ? undefined : ""}>
      {/* El lugar: una línea de 20, como `.lugar`. */}
      <div style={{ height: 20, display: "flex", alignItems: "center" }}>
        <Esq w={90} h={13} />
      </div>
      <div className={s.ahora} style={{ marginTop: 2, minHeight: 81 }}>
        <div style={{ display: "grid", gap: 8, alignContent: "start", paddingTop: 4 }}>
          <Esq w={84} h={50} r={8} />
          <Esq w={120} h={15} />
        </div>
        <div style={{ display: "grid", gap: 8, justifyItems: "end", alignContent: "start", marginTop: 6 }}>
          <Esq w={118} h={13} />
          <Esq w={96} h={13} />
          <Esq w={110} h={13} />
        </div>
      </div>
      {/* Las ocho horas con las MISMAS piezas que las de verdad (`.horas`,
          `.hora`, la hora, el icono, la cifra y el viento), con el texto
          transparente: miden exactamente lo mismo, con o sin puesta de sol. */}
      <ol className={s.horas}>
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className={s.hora}>
            <small className={cn(s.esq, s.esqTexto)}>00</small>
            <span className={cn(s.esq, s.iconoHora)} />
            <b className={cn(s.esq, s.esqTexto)}>10°</b>
            <em className={cn(s.viento, s.esqTexto)}>
              <ArrowUp className={s.flecha} />
              12
            </em>
          </li>
        ))}
      </ol>
      {/* El consejo: 26 de aire (lo que deja el rótulo de la banda) y una línea. */}
      <div style={{ marginTop: 26, height: 19, display: "flex", alignItems: "center" }}>
        <Esq w="72%" h={13} />
      </div>
    </div>
  );
}

/** Una silueta de sesión con calentamiento, series y vuelta a la calma: no un bloque gris. */
const SILUETA = [
  0.3, 0.42, 0.5, 0.95, 0.2, 0.95, 0.2, 0.95, 0.2, 0.95, 0.2, 0.46, 0.3,
];

export function EsqueletoDeSesion() {
  return (
    <div aria-hidden>
      <div className={cn(s.tarjeta, s.sesion)}>
        <div className={s.esqFila}>
          <Esq className={s.esqCuadro} h={28} w={28} r={7} />
          <Esq w={120} h={15} />
          <Esq w={46} h={20} r={8} style={{ marginLeft: "auto" }} />
        </div>
        <Esq w="72%" h={24} style={{ margin: "12px 0 16px" }} />
        <div className={s.cifras}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ display: "grid", gap: 6 }}>
              <Esq w={52} h={11} />
              <Esq w={64} h={22} />
            </div>
          ))}
        </div>
        <div className={s.esqBarras}>
          {SILUETA.map((a, i) => (
            <Esq key={i} h={Math.round(a * 56)} w="auto" r={2} />
          ))}
        </div>
        <div className={s.pie}>
          <Esq w="58%" h={13} />
          <Esq w={64} h={13} />
        </div>
      </div>
      <div className={s.acciones}>
        <Esq h={50} r={10} />
        <Esq h={50} r={10} />
      </div>
    </div>
  );
}

/** Cabecera de sección como la de verdad, para que el esqueleto ocupe lo mismo. */
export function CabezaDeSeccion({
  titulo,
  detalle,
  enlace,
  primera = false,
  id,
}: {
  titulo: string;
  /** Al lado del título, en gris («Semana 2 de 3»). En la misma línea: no mueve nada al llegar. */
  detalle?: React.ReactNode;
  enlace?: React.ReactNode;
  primera?: boolean;
  id?: string;
}) {
  return (
    <div className={cn(s.cabeza, primera && s.primera)}>
      <div className={s.cabezaTitulo}>
        <h2 id={id}>{titulo}</h2>
        {detalle ? <span className={s.cabezaDetalle}>{detalle}</span> : null}
      </div>
      {enlace}
    </div>
  );
}

/** «Tu semana», con su cabecera: la sección entera llega (o no) de una vez. */
export function SemanaEsqueleto() {
  return (
    <div>
      <CabezaDeSeccion titulo="Tu semana" />
      <TuSemanaEsqueleto />
    </div>
  );
}

/**
 * La pantalla entera mientras se sabe quién eres (`loading.tsx` y el primer
 * `<Suspense>`): el título grande, el tiempo, la sesión, la semana y la forma.
 */
export function EsqueletoDeHoy() {
  return (
    <Page className={s.pagina}>
      <div role="status" aria-busy="true">
        <span className="sr-only">Cargando hoy…</span>
        <CabeceraGrande titulo="Hoy" subtitulo={<Esq w={210} h={15} style={{ marginTop: 3 }} />} />
        <div className={s.primera}>
          <EsqueletoDelTiempo />
        </div>
        <CabezaDeSeccion titulo="Tu sesión" />
        <EsqueletoDeSesion />
        <SemanaEsqueleto />
        <CabezaDeSeccion titulo="Tu forma" />
        <TarjetaDeFormaEsqueleto />
      </div>
    </Page>
  );
}
