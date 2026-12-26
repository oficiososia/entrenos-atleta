import type { ReactNode } from "react";

import { CLASE_PIE, CLASE_ROTULO } from "@/components/cuenta/lista-de-ajustes";
import { cn } from "@/lib/utils";

import r from "./rutas-ajustes.module.css";

/**
 * Las piezas de «Mis rutas» que el kit de Ajustes no trae
 * (`components/cuenta/lista-de-ajustes.tsx`), con su misma base de iPhone
 * (23-dic-2026). Sin hooks: valen en servidor y en cliente.
 */

/**
 * Una SECCIÓN: el rótulo gris de un grupo (el del kit) con algo debajo que no
 * es una tarjeta de filas (un selector segmentado, unos chips, un mapa, una
 * tabla), y su pie. Lo que sí son filas va en `<GrupoDeAjustes>`.
 *
 * `ancha`: en ordenador no se queda en la columna de 720 (un mapa).
 */
export function SeccionDeRutas({
  id,
  titulo,
  pie,
  ancha = false,
  children,
  className,
}: {
  id: string;
  titulo?: ReactNode;
  pie?: ReactNode;
  ancha?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={titulo ? id : undefined}
      data-sin-rotulo={titulo ? undefined : ""}
      data-ancha={ancha ? "" : undefined}
      className={cn(r.seccion, className)}
    >
      {titulo ? (
        <h2 id={id} className={CLASE_ROTULO}>
          {titulo}
        </h2>
      ) : null}
      {children}
      {pie ? <p className={CLASE_PIE}>{pie}</p> : null}
    </section>
  );
}

/**
 * EL VACÍO de una pantalla: una tarjeta lisa que dice qué es esto, por qué
 * está vacío y, si hay por dónde empezar, el botón (`accion`, ya con su forma).
 */
export function VacioDeRutas({
  icono,
  titulo,
  children,
  accion,
}: {
  icono?: ReactNode;
  titulo: string;
  /** Qué es y por qué está vacío: una o dos frases. */
  children: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className={r.vacio}>
      {icono}
      <h2 className={r.vacioTitulo}>{titulo}</h2>
      <p className={r.vacioTexto}>{children}</p>
      {accion ? <div className={r.vacioAccion}>{accion}</div> : null}
    </div>
  );
}

/** La clase del icono de un `<VacioDeRutas>`. */
export const CLASE_ICONO_DEL_VACIO = r.vacioIcono;

/** Una frase suelta en su tarjeta lisa (lo que no se ha podido leer, lo que falta por elegir). */
export function NotaDeRutas({ children, alerta = false }: { children: ReactNode; alerta?: boolean }) {
  return (
    <p className={r.nota} role={alerta ? "alert" : undefined}>
      {children}
    </p>
  );
}
